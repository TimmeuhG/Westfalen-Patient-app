import type { Accessory, Device } from '../data/types';
import { hasAny, normalize } from './text';
import { triage, type Triage } from './triage';

/**
 * Accessoire-advies: de patiënt beschrijft een klacht of wens in gewone taal
 * ("mijn neus is droog") en krijgt de producten die passen bij de eigen apparatuur.
 * Gesimuleerde AI op basis van regels; de regels verwijzen naar accessoire-id's uit de catalogus.
 */

export interface AdviceRule {
  id: string;
  /** Herkenningspatronen (genormaliseerd, zie normalize) */
  match: readonly string[];
  /** Wat de assistent begrijpt, in de woorden van de patiënt */
  understood: string;
  accessoryIds: string[];
  /** Uitleg waarom dit helpt */
  why: string;
  /** Comfortartikel uit de webshop (niet via de vergoede zorg) */
  webshop?: WebshopTip;
  /** Extra advies dat geen product is */
  tip?: string;
}

export interface WebshopTip {
  name: string;
  text: string;
  url: string;
  image: { src: string; alt: string };
}

export interface AccessorySuggestion {
  accessory: Accessory;
  device: Device;
  why: string;
}

export interface AccessoryAdvice {
  triage: Triage;
  /** Wat de assistent begreep, voor in de kop van het antwoord */
  understood: string[];
  suggestions: AccessorySuggestion[];
  webshop: WebshopTip[];
  tips: string[];
}

const WEBSHOP_GEL: WebshopTip = {
  name: 'Carbomeer watergel',
  text: 'Gel op waterbasis voor een droge neus. Gebruik geen vaseline: dat is niet veilig in combinatie met zuurstof.',
  url: 'https://westfalenmedical.com/zuurstof/carbomeer-watergel-1-100gram/',
  image: { src: 'img/webshop/neusgel.jpg', alt: 'Tube carbomeer watergel' },
};

export const ADVICE_RULES: AdviceRule[] = [
  {
    id: 'droog',
    match: [' droog', ' droge', ' uitgedroogd', ' bloedneus', ' neusbloed', ' korstjes', ' geirriteerd', ' irritatie', ' keel', ' prikt'],
    understood: 'uw neus of keel is droog of geïrriteerd',
    accessoryIds: ['acc-bevochtiger'],
    why: 'Maakt de zuurstof vochtiger, zodat uw neus en keel minder uitdrogen.',
    webshop: WEBSHOP_GEL,
    tip: 'Drink voldoende water en zet de verwarming niet te hoog.',
  },
  {
    id: 'oren',
    match: [' oren', ' oor ', ' achter mijn oor', ' knelt', ' drukt', ' schuurt', ' pijnlijk', ' wondje', ' rode plek'],
    understood: 'de neusbril knelt of schuurt',
    accessoryIds: ['acc-neusbril'],
    why: 'Een nieuwe, zachte neusbril. Een oude neusbril wordt hard en gaat sneller schuren.',
    tip: 'Vervang de neusbril elke week. Knelt hij nog steeds? Bel ons, dan zoeken wij een ander model.',
  },
  {
    id: 'neusbril',
    match: [' neusbril', ' neusstukje', ' vies', ' verkleurd', ' hard geworden', ' stijf'],
    understood: 'u heeft een nieuwe neusbril nodig',
    accessoryIds: ['acc-neusbril'],
    why: 'Wij adviseren de neusbril één keer per week te vervangen.',
  },
  {
    id: 'bereik',
    match: [' te kort', ' langer', ' lopen', ' rondlopen', ' andere kamer', ' keuken', ' slaapkamer', ' boven', ' trap', ' tuin', ' bereik', ' verder'],
    understood: 'u wilt verder kunnen lopen met uw zuurstof',
    accessoryIds: ['acc-slang', 'acc-connector'],
    why: 'Een verlengslang van 12 meter, met een draaiconnector om de slangen te koppelen.',
    tip: 'Leg de slang niet over een drempel of onder een deur, zodat u er niet over struikelt.',
  },
  {
    id: 'knoop',
    match: [' knoop', ' knopen', ' verdraait', ' gedraaid', ' kink', ' krul', ' struikel', ' slang'],
    understood: 'de slang raakt in de knoop of is beschadigd',
    accessoryIds: ['acc-connector', 'acc-slang'],
    why: 'Een draaiconnector draait mee, zodat de slang niet in de knoop raakt.',
  },
  {
    id: 'filter',
    match: [' stof', ' stoffig', ' filter', ' huisdier', ' haren', ' kat', ' hond', ' vuil'],
    understood: 'het filter is vies of er is veel stof',
    accessoryIds: ['acc-groffilter', 'acc-inlaatfilter'],
    why: 'Het groffilter houdt grof stof tegen; het inlaatfilter vangt de rest.',
    tip: 'Het zwarte groffilter kunt u uitspoelen en goed laten drogen.',
  },
  {
    id: 'mond',
    match: [' mond', ' mondademhaling', ' door mijn mond', ' masker'],
    understood: 'u ademt vaak door uw mond',
    accessoryIds: ['acc-masker'],
    why: 'Een masker over neus en mond. Alleen als uw arts dit heeft voorgeschreven.',
    tip: 'Overleg eerst met uw longarts of longverpleegkundige.',
  },
  {
    id: 'onderweg',
    match: [' tas', ' rugzak', ' handen vrij', ' dragen', ' zwaar', ' onderweg', ' wandelen', ' boodschappen', ' fietsen', ' rollator', ' schouder'],
    understood: 'u wilt uw mobiele apparaat makkelijker meenemen',
    accessoryIds: ['acc-rugzak', 'acc-draagtas'],
    why: 'Met een rugzak heeft u beide handen vrij; de draagtas gaat over de schouder.',
  },
  {
    id: 'kapot',
    match: [' kapot', ' gescheurd', ' versleten', ' gebroken', ' lek'],
    understood: 'er is iets kapot of versleten',
    accessoryIds: ['acc-neusbril', 'acc-slang', 'acc-draagtas'],
    why: 'Vervang een kapot onderdeel. Weet u niet welk onderdeel? Stuur een foto via Contact.',
  },
];

/**
 * Zoekt passende accessoires bij een klacht. Alleen accessoires die bij een apparaat
 * van de patiënt passen komen in het advies; per accessoire het eerste passende apparaat.
 */
export function adviseAccessories(
  complaint: string,
  devices: Device[],
  accessoriesByDevice: Record<string, Accessory[]>,
): AccessoryAdvice {
  const norm = normalize(complaint);
  const t = triage(complaint);
  const rules = ADVICE_RULES.filter((r) => hasAny(norm, r.match));
  const suggestions: AccessorySuggestion[] = [];
  const seen = new Set<string>();
  for (const rule of rules) {
    for (const accId of rule.accessoryIds) {
      if (seen.has(accId)) continue;
      // Mobiel apparaat eerst bij 'onderweg', anders de volgorde van de apparaten.
      const ordered = rule.id === 'onderweg' ? [...devices].sort((a) => (a.kind === 'mobiel' ? -1 : 1)) : devices;
      for (const device of ordered) {
        const accessory = accessoriesByDevice[device.id]?.find((a) => a.id === accId);
        if (accessory) {
          suggestions.push({ accessory, device, why: rule.why });
          seen.add(accId);
          break;
        }
      }
    }
  }
  return {
    triage: t,
    understood: rules.map((r) => r.understood),
    suggestions: suggestions.slice(0, 4),
    webshop: rules.flatMap((r) => (r.webshop ? [r.webshop] : [])),
    tips: rules.flatMap((r) => (r.tip ? [r.tip] : [])),
  };
}

/** True als de tekst over een klacht of wens gaat waar een accessoire bij helpt. */
export function looksLikeAccessoryNeed(text: string): boolean {
  const norm = normalize(text);
  return ADVICE_RULES.some((r) => hasAny(norm, r.match));
}
