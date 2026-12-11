/**
 * Leest de testfoto's via de uitgerolde serverfunctie en vergelijkt met de echte stand.
 * Gebruik: METER_OCR_URL=https://westfalen-meter-ocr.<account>.workers.dev npm run eval
 * (ALLOWED_ORIGINS moet de origin hieronder bevatten.) Elke foto kost één API-aanroep.
 */
import { readFileSync } from 'node:fs';

const url = process.env.METER_OCR_URL;
if (!url) throw new Error('Zet METER_OCR_URL');
const origin = process.env.ORIGIN ?? 'https://timmeuhg.github.io';
const cases = [
  ['urenteller-02891.png', 2891],
  ['lcd-devilbiss-111-4.png', 111.4],
];
let ok = 0;
for (const [file, expected] of cases) {
  const data = readFileSync(new URL(`../../../tests/fixtures/${file}`, import.meta.url)).toString('base64');
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify({ image: `data:image/png;base64,${data}` }),
  });
  const r = await res.json();
  const pass = r.value === expected;
  ok += pass;
  console.log(pass ? '✓' : '✗', file, 'verwacht', expected, 'kreeg', r);
}
console.log(`${ok}/${cases.length} goed`);
process.exit(ok === cases.length ? 0 : 1);
