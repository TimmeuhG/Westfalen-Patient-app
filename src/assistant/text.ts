/** Hulpfuncties om vrije tekst van de patiënt te herkennen (hoofdletters, accenten en leestekens tellen niet mee). */

export function normalize(text: string): string {
  return ` ${text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;
}

/** True als één van de patronen voorkomt. Patronen zijn al genormaliseerd; ' woord' matcht een woordbegin. */
export function hasAny(norm: string, patterns: readonly string[]): boolean {
  return patterns.some((p) => norm.includes(p));
}

/** Aantal patronen dat voorkomt; gebruikt om het best passende onderwerp te kiezen. */
export function countAny(norm: string, patterns: readonly string[]): number {
  return patterns.reduce((n, p) => (norm.includes(p) ? n + 1 : n), 0);
}
