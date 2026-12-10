import type {
  AccessoryRequestStatus,
  Appointment,
  TimeSlot,
  Address,
  AppointmentStatus,
  AppointmentType,
  ChangeField,
  ChangeRequestStatus,
  ContactSubject,
} from './types';

const dateFmt = new Intl.DateTimeFormat('nl-NL', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const shortDateFmt = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit' });
const decimalFmt = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 2 });

/** 'YYYY-MM-DD' → lokale datum zonder tijdzoneverschuiving */
export function parseDate(isoDate: string): Date {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDate(isoDate: string): string {
  return capitalize(dateFmt.format(parseDate(isoDate)));
}

export function formatShortDate(isoDate: string): string {
  return shortDateFmt.format(parseDate(isoDate));
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${shortDateFmt.format(d)} om ${timeFmt.format(d).replace(':', '.')} uur`;
}

export function formatHours(n: number): string {
  return `${decimalFmt.format(n)} uur`;
}

const dayMonthFmt = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
const monthFmt = new Intl.DateTimeFormat('nl-NL', { month: 'long' });
const monthYearFmt = new Intl.DateTimeFormat('nl-NL', { month: 'long', year: 'numeric' });

/** 'Dinsdag 15 december' (jaartal alleen als dat niet dit jaar is) */
export function formatDayMonth(isoDate: string): string {
  const d = parseDate(isoDate);
  const label = dayMonthFmt.format(d);
  return capitalize(d.getFullYear() === new Date().getFullYear() ? label : `${label} ${d.getFullYear()}`);
}

/** '10:00' → '10.00' */
export function formatClock(t: string): string {
  return t.replace(':', '.');
}

export function formatTimeSlot(slot: TimeSlot): string {
  return `tussen ${formatClock(slot.from)} en ${formatClock(slot.to)} uur`;
}

export function formatExpectedMonth(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  return y === new Date().getFullYear() ? monthFmt.format(d) : monthYearFmt.format(d);
}

/**
 * Planning van een monteursbezoek in één regel, met duidelijk onderscheid tussen
 * vaste datum en indicatieve aankomsttijd.
 */
export function formatVisitPlanning(a: Pick<Appointment, 'date' | 'timeSlot' | 'expectedMonth'>): string {
  if (a.date && a.timeSlot) return `${formatDayMonth(a.date)} · verwacht ${formatTimeSlot(a.timeSlot)}`;
  if (a.date) return `${formatDayMonth(a.date)} · het tijdvak volgt`;
  if (a.expectedMonth) return `Verwacht in ${formatExpectedMonth(a.expectedMonth)} · de datum volgt`;
  return 'De datum volgt';
}

export function formatAddress(a: Address): string {
  return `${a.street}, ${a.postalCode} ${a.city}`;
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Aantal dagen tussen vandaag en de datum (0 = vandaag, 1 = morgen) */
export function daysFromToday(isoDate: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parseDate(isoDate).getTime() - today.getTime()) / 86_400_000);
}

export function relativeDay(isoDate: string): string | null {
  const d = daysFromToday(isoDate);
  if (d === 0) return 'Vandaag';
  if (d === 1) return 'Morgen';
  if (d === 2) return 'Overmorgen';
  if (d > 2 && d < 14) return `Over ${d} dagen`;
  return null;
}

export const appointmentTypeLabel: Record<AppointmentType, string> = {
  zuurstoflevering: 'Zuurstoflevering',
  eerste_controle: 'Eerste controle',
  jaarcontrole: 'Jaarcontrole',
  onderhoud: 'Onderhoud',
};

export const appointmentStatusLabel: Record<AppointmentStatus, string> = {
  gepland: 'Gepland',
  gewijzigd: 'Gewijzigd',
  onderweg: 'Onderweg naar u',
  afgerond: 'Afgerond',
  geannuleerd: 'Geannuleerd',
};

export const accessoryStatusLabel: Record<AccessoryRequestStatus, string> = {
  aanvraag_ontvangen: 'Aanvraag ontvangen',
  in_behandeling: 'In behandeling',
  verzonden: 'Verzonden',
  geleverd: 'Geleverd',
  afgewezen: 'Niet toegekend',
};

export const contactSubjectLabel: Record<ContactSubject, string> = {
  levering: 'Levering',
  apparatuur: 'Apparatuur',
  onderhoud: 'Onderhoud',
  accessoires: 'Accessoires',
  overig: 'Iets anders',
};

export const changeFieldLabel: Record<ChangeField, string> = {
  address: 'Adres',
  phone: 'Telefoonnummer',
  email: 'E-mailadres',
  iban: 'IBAN',
};

/** 'nl13test0123456789' → 'NL13 TEST 0123 4567 89' */
export function formatIban(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase().replace(/(.{4})(?=.)/g, '$1 ');
}

/** BSN tonen met alleen de laatste 4 cijfers: '*****9872' */
export function maskBsn(last4: string): string {
  return `*****${last4}`;
}

export const changeStatusLabel: Record<ChangeRequestStatus, string> = {
  in_behandeling: 'In behandeling',
  verwerkt: 'Verwerkt',
};
