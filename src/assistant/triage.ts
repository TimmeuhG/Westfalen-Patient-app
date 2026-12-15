import type { ContactSubject, Urgency } from '../data/types';
import { countAny, hasAny, normalize } from './text';

/**
 * Triage van een vraag of klacht: waar gaat het over en hoe dringend is het?
 * Dit is een regelgebaseerde (gesimuleerde) AI die zonder internet en zonder API-sleutel werkt.
 * Bij twijfel kiest de triage altijd de veiligere kant: liever een keer te vaak 'bel ons' dan te weinig.
 */

export interface Triage {
  urgency: Urgency;
  /** Best passend onderwerp, of null als de tekst nog te weinig zegt */
  subject: ContactSubject | null;
  /** Korte uitleg in eenvoudig Nederlands, voor de patiënt */
  reason: string | null;
}

/** Levensbedreigend: direct 112. */
const ACUTE = [
  ' kan niet ademen',
  ' kan bijna niet ademen',
  ' krijg geen lucht',
  ' geen lucht',
  ' stik',
  ' erg benauwd',
  ' heel benauwd',
  ' zeer benauwd',
  ' ernstig benauwd',
  ' pijn op de borst',
  ' pijn op mijn borst',
  ' borstpijn',
  ' blauwe lippen',
  ' blauw aangelopen',
  ' bewusteloos',
  ' flauwgevallen',
  ' flauw gevallen',
  ' niet aanspreekbaar',
  ' niet wakker',
  ' brand ',
  ' in brand',
  ' brandlucht',
  ' brandgeur',
  ' rookt',
  ' rookontwikkeling',
  ' rook uit',
  ' vlam',
  ' vuur ',
  ' smeult',
  ' verbrand',
];

/** Kan niet wachten, maar geen 112: bel de (24-uurs) lijn van Westfalen Medical. */
const URGENT = [
  ' benauwd',
  ' kortademig',
  ' ademnood',
  ' moeilijk ademen',
  ' slecht ademen',
  ' moeite met ademen',
  ' alarm',
  ' piept',
  ' piep',
  ' werkt niet',
  ' doet het niet',
  ' doet niks',
  ' gaat niet aan',
  ' valt uit',
  ' uitgevallen',
  ' storing',
  ' stroomstoring',
  ' geen zuurstof',
  ' zuurstof is op',
  ' zuurstof op',
  ' fles is leeg',
  ' fles leeg',
  ' cilinder leeg',
  ' bijna op',
  ' lekt',
  ' sist',
  ' foutmelding',
  ' error',
];

const SUBJECTS: Record<ContactSubject, readonly string[]> = {
  levering: [' levering', ' leveren', ' geleverd', ' bezorg', ' cilinder', ' fles', ' flessen', ' zuurstof komt', ' bijna op', ' zuurstof op', ' wanneer komt de zuurstof', ' chauffeur'],
  apparatuur: [' apparaat', ' concentrator', ' alarm', ' piep', ' storing', ' werkt niet', ' doet het niet', ' accu', ' batterij', ' opladen', ' display', ' scherm', ' lampje', ' geluid', ' lawaai', ' rove', ' devilbiss', ' stekker', ' foutmelding', ' uitgevallen', ' gaat niet aan'],
  onderhoud: [' onderhoud', ' monteur', ' controle', ' jaarcontrole', ' servicebezoek', ' service', ' bezoek', ' afspraak', ' langskomen', ' langs komen', ' verzetten', ' verplaatsen', ' afzeggen'],
  accessoires: [' neusbril', ' slang', ' masker', ' tas', ' rugzak', ' filter', ' connector', ' bevochtiger', ' bestellen', ' bestelling', ' accessoire', ' droge neus', ' neus is droog', ' oren'],
  overig: [' factuur', ' rekening', ' betalen', ' vergoeding', ' stroomkosten', ' verzekering', ' verhuis', ' adres', ' iban', ' rekeningnummer', ' e mail', ' email', ' vakantie', ' reis', ' vliegen', ' overleden'],
};

/** Volgorde bij gelijke score: het meest specifieke onderwerp eerst. */
const PRIORITY: ContactSubject[] = ['accessoires', 'onderhoud', 'levering', 'apparatuur', 'overig'];

export function triage(text: string): Triage {
  const norm = normalize(text);
  if (norm.trim().length < 3) return { urgency: 'normaal', subject: null, reason: null };

  let subject: ContactSubject | null = null;
  let best = 0;
  for (const s of PRIORITY) {
    const score = countAny(norm, SUBJECTS[s]);
    if (score > best) {
      best = score;
      subject = s;
    }
  }

  if (hasAny(norm, ACUTE))
    return {
      urgency: 'acuut',
      subject: subject ?? 'overig',
      reason: 'Uw bericht klinkt als een noodsituatie. Wacht niet op een antwoord, maar bel direct 112.',
    };
  if (hasAny(norm, URGENT))
    return {
      urgency: 'spoed',
      subject: subject ?? 'apparatuur',
      reason: 'Bel ons, wij zijn dag en nacht bereikbaar. Verstuurt u toch het formulier? Dan pakken wij uw vraag met voorrang op.',
    };
  return { urgency: 'normaal', subject, reason: subject ? 'Dit kan wachten. Wij reageren binnen 2 werkdagen.' : null };
}
