/**
 * Tellerstand herkennen op een foto van het display.
 *
 * Contract: de herkenning doet altijd een VOORSTEL. De patiënt bevestigt of corrigeert
 * de stand zelf voordat die wordt verstuurd.
 *
 * Twee uitvoeringen met hetzelfde contract:
 * - VisionRecognizer: stuurt de foto naar een kleine serverfunctie (server/meter-ocr) die
 *   Claude laat aflezen. Leest echte tellers (rolteller, lcd) betrouwbaar. Actief als
 *   VITE_METER_OCR_URL is ingesteld.
 * - TesseractRecognizer: OCR in de browser, zelf gehost in public/ocr. De foto verlaat het
 *   apparaat niet, maar leest echte tellerfoto's slecht. Terugval als de serverfunctie
 *   niet is ingesteld of niet bereikbaar is.
 */
export interface RecognitionResult {
  /** Herkende stand in uren, of null als er geen bruikbaar getal is gevonden */
  value: number | null;
  /** Ruwe tekst, voor controle */
  text: string;
  /** Zekerheid 0–100 */
  confidence: number;
}

export interface MeterReadingRecognizer {
  recognize(imageDataUrl: string): Promise<RecognitionResult>;
}

/** Onder deze zekerheid vragen wij de patiënt extra goed te controleren. */
export const LOW_CONFIDENCE = 70;

/** Kiest uit OCR-tekst het meest waarschijnlijke getal: het langste getal, eventueel met decimaal. */
export function pickMeterValue(text: string): number | null {
  const candidates = (text.match(/\d[\d.\s]*(?:[.,]\d{1,2})?/g) ?? [])
    .map((c) => c.replace(/\s+/g, ''))
    .map((c) => {
      // Komma = decimaal. Punt met precies 3 cijfers erna = duizendtal, anders decimaal.
      let n = c.replace(/\.(?=\d{3}(\D|$))/g, '');
      n = n.replace(',', '.');
      if ((n.match(/\./g) ?? []).length > 1) n = n.replace(/\.(?=.*\.)/g, '');
      return n;
    })
    .filter((c) => /^\d+(\.\d{1,2})?$/.test(c));
  if (candidates.length === 0) return null;
  const best = candidates.sort((a, b) => b.replace('.', '').length - a.replace('.', '').length)[0];
  // Een urenteller heeft vrijwel altijd minstens 3 cijfers; korter is waarschijnlijk ruis.
  if (best.split('.')[0].length < 3) return null;
  const value = Number(best);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** Laadt de foto als grijswaarden, geschaald naar een breedte die goed leest. */
async function loadGray(dataUrl: string): Promise<{ w: number; h: number; gray: Uint8ClampedArray }> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const scale = Math.min(3, 1400 / img.naturalWidth);
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  const gray = new Uint8ClampedArray(w * h);
  for (let i = 0, j = 0; i < px.length; i += 4, j++) gray[j] = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
  return { w, h, gray };
}

/** Otsu-drempel: scheidt cijfers van achtergrond, ook bij lcd-displays met weinig contrast. */
function otsu(gray: Uint8ClampedArray): number {
  const hist = new Array(256).fill(0);
  for (const g of gray) hist[g]++;
  const total = gray.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0,
    wB = 0,
    best = 0,
    threshold = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB,
      mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) {
      best = between;
      threshold = t;
    }
  }
  return threshold;
}

/** Varianten van de foto: zwart-wit (Otsu), en omgekeerd voor lichte cijfers op een donker display. */
function variants(src: { w: number; h: number; gray: Uint8ClampedArray }): HTMLCanvasElement[] {
  const t = otsu(src.gray);
  return [false, true].map((invert) => {
    const canvas = document.createElement('canvas');
    canvas.width = src.w;
    canvas.height = src.h;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(src.w, src.h);
    for (let j = 0, i = 0; j < src.gray.length; j++, i += 4) {
      const dark = src.gray[j] < t;
      const v = dark !== invert ? 0 : 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  });
}

class TesseractRecognizer implements MeterReadingRecognizer {
  private worker: Promise<import('tesseract.js').Worker> | null = null;

  private getWorker() {
    if (!this.worker) {
      const base = new URL(`${import.meta.env.BASE_URL}ocr/`, window.location.href).href;
      this.worker = import('tesseract.js').then(async ({ createWorker }) => {
        const w = await createWorker('eng', 1, {
          workerPath: `${base}worker.min.js`,
          corePath: base,
          langPath: base,
          gzip: true,
          workerBlobURL: false,
        });
        await w.setParameters({ tessedit_char_whitelist: '0123456789.,' });
        return w;
      });
      this.worker.catch(() => (this.worker = null));
    }
    return this.worker;
  }

  async recognize(imageDataUrl: string): Promise<RecognitionResult> {
    const [worker, gray] = await Promise.all([this.getWorker(), loadGray(imageDataUrl)]);
    const { PSM } = await import('tesseract.js');
    let best: RecognitionResult = { value: null, text: '', confidence: 0 };
    const score = (r: RecognitionResult) =>
      r.value == null ? -1 : String(r.value).replace('.', '').length * 100 + r.confidence;
    // Probeer een paar varianten en kies het meest overtuigende getal.
    for (const canvas of variants(gray)) {
      for (const psm of [PSM.SPARSE_TEXT, PSM.SINGLE_BLOCK]) {
        await worker.setParameters({ tessedit_pageseg_mode: psm });
        const { data } = await worker.recognize(canvas);
        const text = data.text.trim();
        const r = { value: pickMeterValue(text), text, confidence: Math.round(data.confidence) };
        if (score(r) > score(best)) best = r;
      }
      if (best.value != null && best.confidence >= 85) break;
    }
    return best;
  }
}

/** Verkleint de foto voor verzending: lange zijde maximaal 1568 px, JPEG. */
async function shrink(dataUrl: string): Promise<string> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const scale = Math.min(1, 1568 / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export class VisionRecognizer implements MeterReadingRecognizer {
  constructor(
    private url: string,
    private fallback: MeterReadingRecognizer,
  ) {}

  async recognize(imageDataUrl: string): Promise<RecognitionResult> {
    try {
      const res = await fetch(this.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: await shrink(imageDataUrl) }),
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) throw new Error(`status ${res.status}`);
      const r = (await res.json()) as RecognitionResult;
      const value = typeof r.value === 'number' && Number.isFinite(r.value) && r.value > 0 ? r.value : null;
      return { value, text: String(r.text ?? ''), confidence: value == null ? 0 : Number(r.confidence) || 0 };
    } catch {
      // Serverfunctie niet bereikbaar: dan toch proberen in de browser
      return this.fallback.recognize(imageDataUrl);
    }
  }
}

let instance: MeterReadingRecognizer | null = null;

/** Adres van de serverfunctie die Claude de foto laat aflezen (leeg = alleen OCR in de browser). */
const VISION_URL = import.meta.env.VITE_METER_OCR_URL as string | undefined;

export function getMeterRecognizer(): MeterReadingRecognizer {
  // Tests kunnen tijdens ontwikkelen een eigen herkenner instellen.
  const dev = import.meta.env.DEV
    ? (window as unknown as { __meterRecognizer?: MeterReadingRecognizer; __meterVisionUrl?: string })
    : {};
  if (dev.__meterRecognizer) return dev.__meterRecognizer;
  if (dev.__meterVisionUrl) return new VisionRecognizer(dev.__meterVisionUrl, new TesseractRecognizer());
  return (instance ??= VISION_URL
    ? new VisionRecognizer(VISION_URL, new TesseractRecognizer())
    : new TesseractRecognizer());
}
