/** Invoercontrole. Geeft een foutmelding in eenvoudig Nederlands, of null als de invoer klopt. */

export const MAX_METER_HOURS = 200_000;

export function parseMeterInput(raw: string): { hours: number | null; error: string | null } {
  const cleaned = raw.trim().replace(/[.\s]/g, '');
  if (cleaned === '')
    return { hours: null, error: 'Vul de tellerstand in. U vindt deze op het display van uw apparaat.' };
  if (/,/.test(cleaned)) return { hours: null, error: 'Vul alleen hele uren in, zonder komma. Bijvoorbeeld: 12500.' };
  if (!/^\d+$/.test(cleaned)) return { hours: null, error: 'Gebruik alleen cijfers. Bijvoorbeeld: 12500.' };
  const hours = Number(cleaned);
  if (hours <= 0) return { hours: null, error: 'De tellerstand moet hoger zijn dan 0.' };
  if (hours > MAX_METER_HOURS)
    return { hours: null, error: 'Deze tellerstand is te hoog. Controleer het aantal cijfers.' };
  return { hours, error: null };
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

export function validateEmail(raw: string): string | null {
  if (!raw.trim()) return 'Vul uw e-mailadres in.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw.trim()))
    return 'Vul een geldig e-mailadres in, bijvoorbeeld naam@voorbeeld.nl.';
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
