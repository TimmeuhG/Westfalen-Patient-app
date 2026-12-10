// Kopieert de OCR-bestanden (Tesseract) naar public/ocr, zodat de app ze zelf host:
// geen externe CDN nodig en de foto verlaat het apparaat niet.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const out = join(process.cwd(), 'public', 'ocr');
mkdirSync(out, { recursive: true });

const dir = (pkg) => dirname(require.resolve(`${pkg}/package.json`));
const files = [
  [join(dir('tesseract.js'), 'dist', 'worker.min.js'), 'worker.min.js'],
  ...['tesseract-core-lstm', 'tesseract-core-simd-lstm', 'tesseract-core-relaxedsimd-lstm'].map((n) => [
    join(dir('tesseract.js-core'), `${n}.wasm.js`),
    `${n}.wasm.js`,
  ]),
  [join(dir('@tesseract.js-data/eng'), '4.0.0_best_int', 'eng.traineddata.gz'), 'eng.traineddata.gz'],
];
for (const [src, name] of files) {
  if (!existsSync(src)) throw new Error(`OCR-bestand ontbreekt: ${src}`);
  copyFileSync(src, join(out, name));
}
console.log(`OCR-bestanden gekopieerd naar ${out}`);
