import { config } from '../config';
import type { DataService } from '../data/DataService';
import {
  accessoryStatusLabel,
  appointmentStatusLabel,
  appointmentTypeLabel,
  changeFieldLabel,
  formatDayMonth,
  formatExpectedMonth,
  formatHours,
  formatShortDate,
  formatTimeSlot,
  relativeDay,
} from '../data/format';
import { appointmentCategory, type Accessory, type Appointment, type Device, type Urgency } from '../data/types';
import { adviseAccessories, looksLikeAccessoryNeed } from './accessoryAdvice';
import { hasAny, normalize } from './text';
import { triage } from './triage';

/**
 * "Vraag het Westfalen": beantwoordt vragen in gewone taal met de eigen gegevens van de patiënt.
 *
 * Deze demo gebruikt een gesimuleerde AI (LocalAssistant): herkenning op trefwoorden en antwoorden
 * uit de DataService. Er gaat niets naar internet. Een echte taalmodel-koppeling (bijv. Claude via
 * een eigen server met API-sleutel) implementeert dezelfde interface en kan LocalAssistant vervangen
 * in createAssistant(); de schermen hoeven dan niet te veranderen.
 */

export interface AssistantAction {
  label: string;
  /** Interne route (HashRouter) */
  to?: string;
  /** Externe link of tel:-link */
  href?: string;
  kind?: 'primary' | 'secondary' | 'call' | 'emergency';
}

export interface AssistantAnswer {
  /** Antwoord in eenvoudig Nederlands; ook geschikt om voor te lezen */
  text: string;
  /** Extra regels onder het antwoord, bijvoorbeeld een lijstje */
  bullets?: string[];
  urgency: Urgency;
  actions: AssistantAction[];
  /** Voorgestelde accessoires (alleen bij een accessoirevraag) */
  products?: { name: string; deviceName: string; image?: Accessory['image']; to: string }[];
}

export interface Assistant {
  ask(question: string): Promise<AssistantAnswer>;
}

export function createAssistant(service: DataService): Assistant {
  return new LocalAssistant(service);
}

export const SUGGESTED_QUESTIONS = [
  'Wanneer komt mijn zuurstof?',
  'Wanneer komt de monteur?',
  'Wat was mijn laatste tellerstand?',
  'Mijn neus is droog',
  'Mijn apparaat piept',
  'Wat is jullie telefoonnummer?',
];

const CALL: AssistantAction = { label: `Bel ${config.contactPhoneDisplay}`, href: `tel:${config.contactPhoneTel}`, kind: 'call' };
const CALL_112: AssistantAction = { label: 'Bel 112', href: 'tel:112', kind: 'emergency' };

const isUpcoming = (a: Appointment) => a.status === 'gepland' || a.status === 'gewijzigd' || a.status === 'onderweg';
const byDate = (a: Appointment, b: Appointment) =>
  (a.date ?? `${a.expectedMonth}-99`).localeCompare(b.date ?? `${b.expectedMonth}-99`);

/** 'dinsdag 22 december (over 5 dagen), tussen 10.00 en 12.00 uur' */
function when(a: Appointment): string {
  if (!a.date) return a.expectedMonth ? `ergens in ${formatExpectedMonth(a.expectedMonth)}; de precieze datum volgt nog` : 'op een datum die nog niet bekend is';
  const rel = relativeDay(a.date);
  const day = rel === 'Vandaag' || rel === 'Morgen' || rel === 'Overmorgen' ? `${rel.toLowerCase()}, ${formatDayMonth(a.date).toLowerCase()}` : formatDayMonth(a.date).toLowerCase();
  const slot = a.timeSlot ? `${formatTimeSlot(a.timeSlot)}` : 'Het tijdvak is nog niet bekend';
  return a.timeSlot ? `${day}, ${slot}` : `${day}. ${slot}`;
}

const INTENTS = {
  greeting: [' hallo', ' hoi', ' goedemorgen', ' goedemiddag', ' goedenavond', ' dag ', ' hey'],
  thanks: [' bedankt', ' dank je', ' dank u', ' thanks', ' top ', ' fijn '],
  delivery: [' levering', ' bijna op', ' zuurstof op', ' zuurstof is op', ' zuurstof komt', ' komt mijn zuurstof', ' komt de zuurstof', ' cilinder', ' fles', ' bezorg', ' geleverd', ' leveren', ' chauffeur'],
  visit: [' monteur', ' onderhoud', ' controle', ' servicebezoek', ' bezoek', ' langs'],
  appointments: [' afspraak', ' afspraken', ' agenda', ' planning', ' wanneer komt', ' wanneer komen'],
  meter: [' tellerstand', ' teller', ' urenteller', ' uren ', ' stroomkosten', ' stroom', ' vergoeding'],
  order: [' bestelling', ' aanvraag', ' besteld', ' aangevraagd', ' verzonden'],
  alarm: [' alarm', ' piept', ' piep', ' storing', ' werkt niet', ' doet het niet', ' gaat niet aan', ' foutmelding', ' lampje'],
  filterClean: [' filter schoonmaken', ' filter schoon', ' filter reinigen', ' filter wassen', ' schoonmaken'],
  battery: [' accu', ' batterij', ' opladen', ' laden'],
  travel: [' reis', ' reizen', ' vakantie', ' vliegen', ' vliegtuig', ' buitenland', ' camping'],
  devices: [' apparaat', ' apparaten', ' apparatuur', ' serienummer', ' concentrator'],
  phone: [' telefoonnummer', ' bellen', ' bereikbaar', ' openingstijd', ' openingstijden', ' nummer', ' contact'],
  profile: [' adres', ' verhuis', ' e mail', ' email', ' iban', ' rekeningnummer', ' gegevens', ' wijziging'],
} as const;

export class LocalAssistant implements Assistant {
  constructor(private readonly service: DataService) {}

  async ask(question: string): Promise<AssistantAnswer> {
    const q = normalize(question);
    const t = triage(question);

    // Veiligheid gaat voor: bij acute klachten altijd eerst 112.
    if (t.urgency === 'acuut')
      return {
        text: 'Dit klinkt als een noodsituatie. Bel direct 112. Zet bij brand of rook het zuurstofapparaat uit als dat veilig kan, en ga naar buiten.',
        urgency: 'acuut',
        actions: [CALL_112, CALL],
      };

    if (hasAny(q, INTENTS.alarm) || (t.urgency === 'spoed' && !hasAny(q, INTENTS.delivery))) return this.alarm(q);
    if (hasAny(q, INTENTS.filterClean)) return this.tip('filter');
    if (hasAny(q, INTENTS.travel)) return this.tip('reis');
    if (hasAny(q, INTENTS.battery)) return this.tip('accu');
    if (hasAny(q, INTENTS.meter)) return this.meter(q);
    if (hasAny(q, INTENTS.order)) return this.orders();
    if (hasAny(q, INTENTS.delivery)) return this.delivery(t.urgency);
    if (hasAny(q, INTENTS.visit)) return this.visit();
    if (hasAny(q, INTENTS.appointments)) return this.appointments();
    if (looksLikeAccessoryNeed(question)) return this.accessories(question);
    if (hasAny(q, INTENTS.profile)) return this.profile();
    if (hasAny(q, INTENTS.devices)) return this.devices();
    if (hasAny(q, INTENTS.phone)) return this.phone();
    if (hasAny(q, INTENTS.thanks))
      return { text: 'Graag gedaan! Kan ik nog iets voor u doen?', urgency: 'normaal', actions: [] };
    if (hasAny(q, INTENTS.greeting)) {
      const p = await this.service.patient.getPatient();
      return {
        text: `Hallo ${p.firstName}! Ik ben de digitale assistent van Westfalen Medical. Vraag mij bijvoorbeeld wanneer uw zuurstof komt, of wat u kunt doen als uw neus droog is.`,
        urgency: 'normaal',
        actions: [],
      };
    }
    return {
      text: 'Dat weet ik helaas niet zeker. Stel uw vraag aan een medewerker via het contactformulier, of bel ons. Wij helpen u graag.',
      urgency: 'normaal',
      actions: [{ label: 'Vraag stellen', to: '/contact', kind: 'primary' }, CALL],
    };
  }

  private async delivery(urgency: Urgency): Promise<AssistantAnswer> {
    const list = (await this.service.appointments.listAppointments()).filter((a) => appointmentCategory(a.type) === 'levering');
    const next = list.filter(isUpcoming).sort(byDate)[0];
    const extra: AssistantAction[] = urgency === 'spoed' ? [CALL] : [];
    if (!next)
      return {
        text: 'Er staat op dit moment geen zuurstoflevering gepland. Heeft u bijna geen zuurstof meer? Bel ons dan direct.',
        urgency,
        actions: [CALL, { label: 'Mijn afspraken', to: '/afspraken', kind: 'secondary' }],
      };
    const moved = next.status === 'gewijzigd' ? ' Let op: deze levering is verplaatst.' : '';
    return {
      text: `Uw volgende zuurstoflevering is ${when(next)}.${moved} De status is: ${appointmentStatusLabel[next.status].toLowerCase()}.`,
      urgency,
      actions: [...extra, { label: 'Bekijk mijn afspraken', to: '/afspraken', kind: 'primary' }],
    };
  }

  private async visit(): Promise<AssistantAnswer> {
    const list = (await this.service.appointments.listAppointments()).filter((a) => appointmentCategory(a.type) === 'monteursbezoek');
    const next = list.filter(isUpcoming).sort(byDate)[0];
    if (!next)
      return {
        text: 'Er staat op dit moment geen bezoek van een monteur gepland. Zodra wij een bezoek inplannen, ziet u dat in de app.',
        urgency: 'normaal',
        actions: [{ label: 'Mijn afspraken', to: '/afspraken', kind: 'secondary' }],
      };
    const devices = await this.service.devices.listDevices();
    const device = devices.find((d) => d.id === next.deviceId);
    return {
      text: `De monteur komt ${when(next)} voor ${appointmentTypeLabel[next.type].toLowerCase()}${device ? ` van uw ${device.name.toLowerCase()}` : ''}.`,
      urgency: 'normaal',
      actions: [{ label: 'Bekijk het bezoek', to: `/afspraken/${next.id}`, kind: 'primary' }],
    };
  }

  private async appointments(): Promise<AssistantAnswer> {
    const list = (await this.service.appointments.listAppointments()).filter(isUpcoming).sort(byDate);
    if (list.length === 0)
      return { text: 'U heeft op dit moment geen geplande afspraken.', urgency: 'normaal', actions: [] };
    return {
      text: `U heeft ${list.length === 1 ? 'één geplande afspraak' : `${list.length} geplande afspraken`}:`,
      bullets: list.slice(0, 4).map((a) => `${appointmentTypeLabel[a.type]}: ${when(a)}`),
      urgency: 'normaal',
      actions: [{ label: 'Alle afspraken', to: '/afspraken', kind: 'primary' }],
    };
  }

  private async meter(q: string): Promise<AssistantAnswer> {
    const devices = await this.service.devices.listDevices();
    const bullets: string[] = [];
    for (const d of devices) {
      const r = (await this.service.devices.listMeterReadings(d.id))[0];
      bullets.push(r ? `${d.name}: ${formatHours(r.hours)}, doorgegeven op ${formatShortDate(r.submittedAt.slice(0, 10))}` : `${d.name}: nog geen tellerstand doorgegeven`);
    }
    const how = hasAny(q, [' hoe ', ' doorgeven', ' invullen', ' sturen', ' waarom', ' vergoeding', ' stroomkosten']);
    return {
      text: how
        ? 'U geeft de tellerstand door zodat wij uw stroomkosten kunnen vergoeden. Lees het aantal uren af op het apparaat en vul het in de app in. U mag er een foto bij doen. Dit waren uw laatste standen:'
        : 'Dit zijn de laatste tellerstanden die wij van u hebben ontvangen:',
      bullets,
      urgency: 'normaal',
      actions: [{ label: 'Tellerstand doorgeven', to: '/tellerstand', kind: 'primary' }],
    };
  }

  private async orders(): Promise<AssistantAnswer> {
    const reqs = await this.service.orders.listAccessoryRequests();
    if (reqs.length === 0)
      return {
        text: 'U heeft nog geen accessoires aangevraagd. Wilt u iets bestellen?',
        urgency: 'normaal',
        actions: [{ label: 'Accessoires bestellen', to: '/accessoires', kind: 'primary' }],
      };
    return {
      text: 'Dit zijn uw laatste aanvragen voor accessoires:',
      bullets: reqs.slice(0, 3).map(
        (r) => `${r.requestNumber}: ${r.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}. Status: ${accessoryStatusLabel[r.status].toLowerCase()}.`,
      ),
      urgency: 'normaal',
      actions: [{ label: 'Mijn aanvragen', to: '/accessoires', kind: 'primary' }],
    };
  }

  private async accessories(question: string): Promise<AssistantAnswer> {
    const devices = await this.service.devices.listDevices();
    const byDevice: Record<string, Accessory[]> = {};
    for (const d of devices) byDevice[d.id] = await this.service.orders.listAccessories(d.id);
    const advice = adviseAccessories(question, devices, byDevice);
    const link = `/accessoires?advies=${encodeURIComponent(question)}`;
    if (advice.suggestions.length === 0 && advice.webshop.length === 0)
      return {
        text: 'Ik weet niet precies welk accessoire u nodig heeft. Bekijk de accessoires bij uw apparaat, of stel uw vraag aan een medewerker.',
        urgency: advice.triage.urgency,
        actions: [{ label: 'Accessoires bekijken', to: '/accessoires', kind: 'primary' }, { label: 'Vraag stellen', to: '/contact', kind: 'secondary' }],
      };
    const names = advice.suggestions.map((s) => s.accessory.name.toLowerCase());
    const shop = advice.webshop.map((w) => w.name.toLowerCase());
    const parts = [
      `Ik begrijp dat ${advice.understood[0]}.`,
      names.length ? `Wat kan helpen: ${joinAnd(names.map((n) => `een ${n}`))}.` : '',
      shop.length ? `In onze webshop vindt u ook ${joinAnd(shop)}.` : '',
      advice.tips[0] ?? '',
    ];
    return {
      text: parts.filter(Boolean).join(' '),
      urgency: advice.triage.urgency,
      actions: [{ label: 'Bekijk het advies', to: link, kind: 'primary' }],
      products: advice.suggestions.map((s) => ({
        name: s.accessory.name,
        deviceName: s.device.name,
        image: s.accessory.image,
        to: `/accessoires?apparaat=${s.device.id}&kies=${s.accessory.id}`,
      })),
    };
  }

  private async alarm(q: string): Promise<AssistantAnswer> {
    const devices = await this.service.devices.listDevices();
    const portable = hasAny(q, [' rove', ' mobiel', ' draagbaar', ' accu', ' onderweg']);
    const device: Device | undefined = devices.find((d) => d.kind === (portable ? 'mobiel' : 'stationair')) ?? devices[0];
    const steps = [
      'Blijf rustig. Heeft u nog zuurstof uit een fles? Gebruik die dan.',
      portable ? 'Kijk of de accu is opgeladen, of sluit het apparaat aan op het stopcontact.' : 'Kijk of de stekker goed in het stopcontact zit en of er stroom is.',
      'Kijk of de slang niet geknikt is of los zit.',
      'Gaat het alarm nog steeds af? Bel ons direct. Wij zijn dag en nacht bereikbaar.',
    ];
    return {
      text: `Wat vervelend dat uw ${device ? device.name.toLowerCase() : 'apparaat'} een probleem geeft. Probeer dit:`,
      bullets: steps,
      urgency: 'spoed',
      actions: [CALL],
    };
  }

  private async tip(kind: 'filter' | 'accu' | 'reis'): Promise<AssistantAnswer> {
    const devices = await this.service.devices.listDevices();
    const wanted = kind === 'filter' ? 'filter' : kind === 'accu' ? 'accu' : 'reis';
    const device = devices.find((d) => d.tips?.some((t) => normalize(t.title).includes(wanted))) ?? devices[0];
    const tip = device?.tips?.find((t) => normalize(t.title).includes(wanted));
    const actions: AssistantAction[] = [{ label: 'Mijn apparatuur', to: '/apparatuur', kind: 'secondary' }];
    if (kind === 'filter') actions.unshift({ label: 'Nieuw filter bestellen', to: `/accessoires?advies=${encodeURIComponent('filter is vies')}`, kind: 'primary' });
    if (kind === 'reis') actions.unshift(CALL);
    return {
      text: tip ? `${tip.title}: ${tip.text}` : 'Daar kan ik u niet goed mee helpen. Bel ons gerust.',
      urgency: 'normaal',
      actions,
    };
  }

  private async devices(): Promise<AssistantAnswer> {
    const devices = await this.service.devices.listDevices();
    if (devices.length === 0) return { text: 'Er zijn op dit moment geen apparaten aan u gekoppeld.', urgency: 'normaal', actions: [] };
    return {
      text: `U heeft ${devices.length === 1 ? 'één apparaat' : `${devices.length} apparaten`} van ons:`,
      bullets: devices.map(
        (d) =>
          `${d.name} (${d.model}), serienummer ${d.serialNumber}. ${d.nextMaintenanceDate ? `Volgend onderhoud: ${formatDayMonth(d.nextMaintenanceDate).toLowerCase()}.` : 'De datum van het volgende onderhoud is nog niet bekend.'}`,
      ),
      urgency: 'normaal',
      actions: [{ label: 'Mijn apparatuur', to: '/apparatuur', kind: 'primary' }],
    };
  }

  private phone(): AssistantAnswer {
    return {
      text: `U kunt ons bellen op ${config.contactPhoneDisplay}. ${config.contactHours}`,
      urgency: 'normaal',
      actions: [CALL, { label: 'Vraag stellen', to: '/contact', kind: 'secondary' }],
    };
  }

  private async profile(): Promise<AssistantAnswer> {
    const [p, changes] = await Promise.all([this.service.patient.getPatient(), this.service.patient.listChangeRequests()]);
    const pending = changes.filter((c) => c.status === 'in_behandeling');
    const text = pending.length
      ? `Uw wijziging van ${pending.map((c) => changeFieldLabel[c.field].toLowerCase()).join(' en ')} is nog in behandeling. Tot die tijd gebruiken wij uw huidige gegevens. Uw geregistreerde adres is ${p.address.street}, ${p.address.postalCode} ${p.address.city}.`
      : `Uw geregistreerde adres is ${p.address.street}, ${p.address.postalCode} ${p.address.city}. Klopt er iets niet? Geef een wijziging door bij Profiel.`;
    return { text, urgency: 'normaal', actions: [{ label: 'Naar mijn profiel', to: '/profiel', kind: 'primary' }] };
  }
}

function joinAnd(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} en ${items[items.length - 1]}`;
}
