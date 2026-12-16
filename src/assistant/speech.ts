import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Spraak in en uit via de browser (Web Speech API). Werkt zonder server.
 * Inspreken: Chrome, Edge en Safari. Voorlezen: alle moderne browsers.
 */

interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}

interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const canListen = () => typeof window !== 'undefined' && recognitionCtor() !== null;
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/**
 * Inspreken. onText krijgt tussentijdse tekst (final = false) en de definitieve tekst (final = true).
 */
export function useSpeechInput(onText: (text: string, final: boolean) => void) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const cb = useRef(onText);
  cb.current = onText;

  useEffect(() => () => rec.current?.abort(), []);

  const start = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor) {
      setError('Inspreken werkt niet in deze browser. Typ uw vraag.');
      return;
    }
    stopSpeaking();
    const r = new Ctor();
    r.lang = 'nl-NL';
    r.interimResults = true;
    r.continuous = false;
    let finalText = '';
    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else interim += res[0].transcript;
      }
      cb.current((finalText + interim).trim(), false);
    };
    r.onerror = (e) =>
      setError(
        e.error === 'not-allowed' || e.error === 'service-not-allowed'
          ? 'De app mag de microfoon niet gebruiken. Sta de microfoon toe in uw browser, of typ uw vraag.'
          : e.error === 'no-speech'
            ? 'Ik hoorde niets. Druk op de microfoon en praat duidelijk.'
            : null,
      );
    r.onend = () => {
      setListening(false);
      rec.current = null;
      if (finalText.trim()) cb.current(finalText.trim(), true);
    };
    setError(null);
    setListening(true);
    rec.current = r;
    try {
      r.start();
    } catch {
      setListening(false);
    }
  }, []);

  const stop = useCallback(() => rec.current?.stop(), []);

  return { listening, error, start, stop, supported: canListen() };
}

/* ---------- Voorlezen ---------- */

const VOICE_PREF_KEY = 'westfalen-assistent-stem';

/**
 * Score per stem: hoe natuurlijker, hoe hoger. Neurale stemmen klinken veel menselijker dan de
 * standaard systeemstem: Edge 'Online (Natural)' (Fenna, Colette, Maarten), Google Nederlands (Chrome),
 * Apple 'Premium'/'Enhanced' (Xander, Claire, Ellen).
 */
export function voiceScore(v: SpeechSynthesisVoice): number {
  if (!v.lang.toLowerCase().startsWith('nl')) return -1;
  const n = v.name.toLowerCase();
  let score = v.lang === 'nl-NL' ? 10 : 5; // nl-BE klinkt Vlaams
  if (n.includes('natural')) score += 100;
  if (n.includes('online')) score += 40;
  if (n.includes('premium')) score += 80;
  if (n.includes('enhanced') || n.includes('verbeterd')) score += 60;
  if (n.includes('google')) score += 50;
  if (/fenna|colette|maarten|xander|claire|ellen/.test(n)) score += 10;
  if (n.includes('compact') || n.includes('espeak')) score -= 30;
  return score;
}

/** Nederlandse stemmen, beste eerst. */
export function dutchVoices(): SpeechSynthesisVoice[] {
  if (!canSpeak()) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((v) => voiceScore(v) >= 0)
    .sort((a, b) => voiceScore(b) - voiceScore(a));
}

export function preferredVoiceName(): string | null {
  return localStorage.getItem(VOICE_PREF_KEY);
}

export function setPreferredVoiceName(name: string | null) {
  if (name) localStorage.setItem(VOICE_PREF_KEY, name);
  else localStorage.removeItem(VOICE_PREF_KEY);
}

export function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = dutchVoices();
  const pref = preferredVoiceName();
  return voices.find((v) => v.name === pref) ?? voices[0];
}

/** Stemmen laden in sommige browsers pas na een moment; wacht daar maximaal 1,5 seconde op. */
export function voicesReady(): Promise<void> {
  if (window.speechSynthesis.getVoices().length > 0) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      window.speechSynthesis.removeEventListener('voiceschanged', done);
      resolve();
    };
    window.speechSynthesis.addEventListener('voiceschanged', done);
    setTimeout(done, 1500);
  });
}

/** Hook: lijst met Nederlandse stemmen die bijwerkt zodra de browser ze geladen heeft. */
export function useDutchVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => dutchVoices());
  useEffect(() => {
    if (!canSpeak()) return;
    const update = () => setVoices(dutchVoices());
    update();
    window.speechSynthesis.addEventListener('voiceschanged', update);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', update);
  }, []);
  return voices;
}

const NUMBERS = ['nul', 'één', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'elf', 'twaalf', 'dertien', 'veertien', 'vijftien', 'zestien', 'zeventien', 'achttien', 'negentien', 'twintig', 'eenentwintig', 'tweeëntwintig', 'drieëntwintig'];

/** Kloktijd zoals een mens hem zegt: '08.00' → 'acht uur', '10.30' → 'half elf'. */
function sayTime(h: number, m: number): string {
  if (m === 0) return `${NUMBERS[h] ?? h} uur`;
  if (m === 30) return `half ${NUMBERS[(h + 1) % 24] ?? h + 1}`;
  if (m === 15) return `kwart over ${NUMBERS[h] ?? h}`;
  if (m === 45) return `kwart voor ${NUMBERS[(h + 1) % 24] ?? h + 1}`;
  return `${h} uur ${m}`;
}

/**
 * Maakt tekst geschikt om voor te lezen: tijden, tijdvakken, telefoonnummers, kenmerken en
 * afkortingen worden uitgeschreven zoals een medewerker ze zou zeggen.
 */
export function toSpeech(text: string): string {
  return (
    text
      // 'tussen 08.00 en 12.00 uur' → 'tussen acht en twaalf uur'
      .replace(/(\d{1,2})[.:](\d{2}) en (\d{1,2})[.:](\d{2}) uur/g, (_, h1, m1, h2, m2) => {
        const a = sayTime(+h1, +m1);
        const b = sayTime(+h2, +m2);
        return `${+m1 === 0 && +m2 === 0 ? a.replace(' uur', '') : a} en ${b}`;
      })
      .replace(/\b(\d{1,2})[.:](\d{2}) uur/g, (_, h, m) => sayTime(+h, +m))
      // Telefoonnummers in groepjes, met kleine pauzes
      .replace(/\b0800 ?(\d{3}) ?(\d{2}) ?(\d{2})\b/g, (_, a, b, c) => `nul achthonderd, ${a.split('').join(' ')}, ${b.split('').join(' ')}, ${c.split('').join(' ')}`)
      .replace(/\b112\b/g, 'één één twee')
      // Kenmerken als AV-2026-1001 en serienummers letter voor letter overslaan
      .replace(/\b([A-Z]{2,4})-(\d{4})-(\d{4})\b/g, 'nummer $1 $2 $3')
      .replace(/\bDEMO-[A-Z]+-\d+\b/g, '')
      .replace(/(\d) × /g, '$1 keer ')
      .replace(/\bt\/m\b/g, 'tot en met')
      .replace(/\bbijv\.\s/g, 'bijvoorbeeld ')
      .replace(/\bnr\.\s/g, 'nummer ')
      .replace(/\s*\(([^)]*)\)/g, ', $1,')
      .replace(/\s+,/g, ',')
      .replace(/\s{2,}/g, ' ')
      .trim()
  );
}

/** Splitst in zinnen; elke zin wordt apart uitgesproken, zodat er natuurlijke pauzes vallen. */
function sentences(text: string): string[] {
  return (text.match(/[^.!?:]+[.!?:]*/g) ?? [text]).map((s) => s.trim()).filter(Boolean);
}

let session = 0;

/** Tempofactor bovenop het normale tempo. De pitch-demo zet dit iets hoger, zodat de pitch vlotter loopt. */
let rateBoost = 1;
export function setSpeechRateBoost(factor: number) {
  rateBoost = factor;
}

/** Leest tekst voor met de natuurlijkste Nederlandse stem van het apparaat, in normaal tempo. */
export async function speak(text: string, onEnd?: () => void, opts: { voice?: () => SpeechSynthesisVoice | undefined } = {}) {
  if (!canSpeak()) return;
  const id = ++session;
  window.speechSynthesis.cancel();
  await voicesReady();
  if (id !== session) return;
  const voice = opts.voice ? opts.voice() : pickVoice();
  // Neurale stemmen klinken op normaal tempo het natuurlijkst; de eenvoudige systeemstem iets rustiger.
  const natural = voice ? voiceScore(voice) >= 50 : false;
  const parts = sentences(toSpeech(text));
  parts.forEach((part, i) => {
    const u = new SpeechSynthesisUtterance(part);
    u.lang = voice?.lang ?? 'nl-NL';
    if (voice) u.voice = voice;
    u.rate = (natural ? 1 : 0.95) * rateBoost;
    u.pitch = 1;
    if (i === parts.length - 1) {
      u.onend = () => id === session && onEnd?.();
      u.onerror = () => id === session && onEnd?.();
    }
    window.speechSynthesis.speak(u);
  });
}

export function stopSpeaking() {
  session++;
  if (canSpeak()) window.speechSynthesis.cancel();
}
