/** Invoercontrole. Geeft een foutmelding in eenvoudig Nederlands, of null als de invoer klopt. */

export const MAX_METER_HOURS = 200_000;

/**
 * Leest een tellerstand zoals de patiënt die intypt.
 * Accepteert een komma als decimaalteken (12480,5) en punten als duizendtalscheiding (12.480).
 */
export function parseMeterInput(raw: string): { hours: number | null; error: string | null } {
  const cleaned = raw.trim().replace(/\s/g, '');
  if (cleaned === '')
    return { hours: null, error: 'Vul de tellerstand in. U vindt deze op het display van uw zuurstofapparaat.' };
  if (/^-/.test(cleaned)) return { hours: null, error: 'De tellerstand kan niet negatief zijn.' };
  if (!/^[\d.,]+$/.test(cleaned))
    return { hours: null, error: 'Gebruik alleen cijfers en eventueel een komma. Bijvoorbeeld: 12480 of 12480,5.' };

  let normalized: string;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.'); // 12.480,5
  } else if (/^\d+(,\d+)?$/.test(cleaned)) {
    normalized = cleaned.replace(',', '.'); // 12480,5
  } else if (/^\d+\.\d{1,2}$/.test(cleaned)) {
    normalized = cleaned; // 12480.5 (punt als decimaalteken)
  } else {
    return {
      hours: null,
      error: 'Deze tellerstand klopt niet. Vul het getal in zoals het op het apparaat staat, bijvoorbeeld 12480,5.',
    };
  }
  const decimals = normalized.split('.')[1];
  if (decimals && decimals.length > 2) return { hours: null, error: 'Gebruik maximaal twee cijfers na de komma.' };

  const hours = Number(normalized);
  if (!Number.isFinite(hours)) return { hours: null, error: 'Deze tellerstand klopt niet.' };
  if (hours <= 0) return { hours: null, error: 'De tellerstand moet hoger zijn dan 0.' };
  if (hours > MAX_METER_HOURS)
    return { hours: null, error: 'Deze tellerstand is te hoog. Controleer het aantal cijfers.' };
  return { hours, error: null };
}

/** Afleesdatum: niet in de toekomst en niet vóór de vorige afleesdatum. */
export function validateReadingDate(isoDate: string, today: string, previousDate?: string): string | null {
  if (!isoDate) return 'Vul de datum in waarop u de stand heeft afgelezen.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return 'Vul een geldige datum in.';
  if (isoDate > today) return 'De datum kan niet in de toekomst liggen.';
  if (previousDate && isoDate < previousDate)
    return 'Deze datum ligt vóór uw vorige doorgegeven stand. Controleer de datum.';
  return null;
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function validatePostalCode(raw: string): string | null {
  if (!raw.trim()) return 'Vul uw postcode in.';
  if (!/^[1-9]\d{3}\s?[A-Za-z]{2}$/.test(raw.trim())) return 'Vul een geldige postcode in, bijvoorbeeld 1234 AB.';
  return null;
}

export function normalizePostalCode(raw: string): string {
  const c = raw.trim().replace(/\s/g, '').toUpperCase();
  return `${c.slice(0, 4)} ${c.slice(4)}`;
}

export function validateRequired(raw: string, label: string): string | null {
  return raw.trim() ? null : `Vul ${label} in.`;
}

export function validatePhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-()]/g, '');
  if (!digits) return 'Vul uw telefoonnummer in.';
  if (!/^(\+31|0031|0)\d{9}$/.test(digits))
    return 'Vul een geldig telefoonnummer in van 10 cijfers, bijvoorbeeld 06 12345678.';
  return null;
}

/** IBAN: landcode, controlegetal (mod-97) en voor NL precies 18 tekens. */
export function validateIban(raw: string): string | null {
  const v = raw.replace(/\s+/g, '').toUpperCase();
  if (!v) return 'Vul uw IBAN in.';
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(v)) return 'Dit is geen geldig IBAN. Een Nederlands IBAN begint met NL en heeft 18 tekens.';
  if (v.startsWith('NL') && !/^NL\d{2}[A-Z]{4}\d{10}$/.test(v))
    return 'Een Nederlands IBAN heeft 18 tekens, bijvoorbeeld NL12 BANK 0123 4567 89.';
  const rearranged = v.slice(4) + v.slice(0, 4);
  let rest = 0;
  for (const ch of rearranged) {
    const n = ch >= 'A' ? (ch.charCodeAt(0) - 55).toString() : ch;
    for (const d of n) rest = (rest * 10 + Number(d)) % 97;
  }
  if (rest !== 1) return 'Dit IBAN klopt niet. Controleer de cijfers en letters nog eens.';
  return null;
}

export function validateEmail(raw: string): string | null {
  if (!raw.trim()) return 'Vul uw e-mailadres in.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw.trim()))
    return 'Vul een geldig e-mailadres in, bijvoorbeeld naam@voorbeeld.nl.';
  return null;
}

/** Overlijdensdatum: verplicht, niet in de toekomst en niet onwaarschijnlijk ver terug. */
export function validateDateOfDeath(isoDate: string, today: string): string | null {
  if (!isoDate) return 'Vul de datum van overlijden in.';
  if (isoDate > today) return 'De datum van overlijden kan niet in de toekomst liggen.';
  if (isoDate < '2000-01-01') return 'Controleer de datum van overlijden.';
  return null;
}

export const CERTIFICATE_MAX_BYTES = 10 * 1024 * 1024;
const CERTIFICATE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp'];

export function validateCertificate(file: { type: string; size: number; name: string } | null): string | null {
  if (!file) return 'Voeg de overlijdensakte toe. Een foto of scan (pdf) is goed.';
  const typeOk = CERTIFICATE_TYPES.includes(file.type) || /\.(pdf|jpe?g|png|heic|heif|webp)$/i.test(file.name);
  if (!typeOk) return 'Dit bestand kunnen wij niet openen. Kies een pdf of een foto.';
  if (file.size > CERTIFICATE_MAX_BYTES) return 'Dit bestand is te groot (maximaal 10 MB). Maak een nieuwe foto of scan.';
  if (file.size === 0) return 'Dit bestand is leeg. Kies een ander bestand.';
  return null;
}

export const QUESTION_MIN = 10;
export const QUESTION_MAX = 1000;

export function validateQuestion(raw: string): string | null {
  const t = raw.trim();
  if (!t) return 'Schrijf uw vraag op.';
  if (t.length < QUESTION_MIN) return 'Uw vraag is erg kort. Beschrijf iets uitgebreider waar het om gaat.';
  if (t.length > QUESTION_MAX) return `Uw vraag is te lang. Gebruik maximaal ${QUESTION_MAX} tekens.`;
  return null;
}
