import { canSpeak, dutchVoices, pickVoice, speak, stopSpeaking, voiceScore } from '../assistant/speech';

/**
 * Regisseur van de pitch-demo: beweegt een cursor over de echte app, klikt, typt en laat een
 * verteller voorlezen wat er gebeurt. Alles draait in de browser, zonder opname of server.
 */

export type Target = string | (() => Element | null | undefined);

export interface PitchState {
  running: boolean;
  paused: boolean;
  finished: boolean;
  chapter: number;
  caption: string;
  cursor: { x: number; y: number; visible: boolean; clicking: boolean };
  highlight: Element | null;
}

export const CHAPTERS = ['Het probleem', 'Startscherm', 'Zelf regelen', 'AI-assistent', 'Slim contact', 'Resultaat'];

const initial: PitchState = {
  running: false,
  paused: false,
  finished: false,
  chapter: 0,
  caption: '',
  cursor: { x: 0, y: 0, visible: false, clicking: false },
  highlight: null,
};

let state = initial;
const listeners = new Set<() => void>();

export const pitchStore = {
  get: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  set(patch: Partial<PitchState>) {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  reset() {
    state = initial;
    listeners.forEach((l) => l());
  },
};

export class Cancelled extends Error {}

/**
 * Verteller: een andere Nederlandse stem dan de assistent (bijvoorbeeld Maarten naast Fenna),
 * zodat het publiek hoort wie de demo uitlegt en wie de app is.
 */
export function narratorVoice(): SpeechSynthesisVoice | undefined {
  const assistant = pickVoice();
  const voices = dutchVoices();
  const other = voices.find((v) => v.name !== assistant?.name && voiceScore(v) >= (assistant ? Math.min(voiceScore(assistant), 50) : 0));
  return other ?? assistant;
}

const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

export class Director {
  private cancelled = false;

  constructor(private readonly navigate: (path: string) => void) {}

  cancel() {
    this.cancelled = true;
    stopSpeaking();
  }

  get isCancelled() {
    return this.cancelled;
  }

  private check() {
    if (this.cancelled) throw new Cancelled();
  }

  /** Wacht, en telt niet door zolang de demo gepauzeerd is. */
  async sleep(ms: number) {
    let left = ms;
    while (left > 0) {
      this.check();
      const step = Math.min(left, 100);
      await new Promise((r) => setTimeout(r, step));
      if (!pitchStore.get().paused) left -= step;
    }
    this.check();
  }

  private async untilResumed() {
    while (pitchStore.get().paused) {
      this.check();
      await new Promise((r) => setTimeout(r, 100));
    }
    this.check();
  }

  chapter(i: number) {
    pitchStore.set({ chapter: i });
  }

  /**
   * Verteller spreekt de tekst uit; de ondertitel staat in beeld. Acties in `during` (wijzen, klikken)
   * lopen tegelijk met de stem, zodat het scherm meebeweegt met wat er gezegd wordt.
   */
  async say(text: string, during?: () => Promise<unknown>) {
    if (!during) return this.speakLine(text);
    await Promise.all([this.speakLine(text), this.sleep(150).then(during)]);
  }

  private async speakLine(text: string) {
    await this.untilResumed();
    pitchStore.set({ caption: text });
    // Zonder spraak (of als de spraak blijft hangen) lopen we op leestempo door.
    const readTime = Math.max(2500, words(text) * 340);
    if (!canSpeak()) {
      await this.sleep(readTime);
      return;
    }
    let done = false;
    await speak(text, () => (done = true), { voice: narratorVoice });
    const started = Date.now();
    const maxTime = Math.max(6000, words(text) * 900);
    while (!done) {
      this.check();
      await new Promise((r) => setTimeout(r, 100));
      if (!pitchStore.get().paused && Date.now() - started > maxTime) break;
      // Als de browser niets uitspreekt (geen stem, geblokkeerd), na de leestijd verder
      if (!window.speechSynthesis.speaking && !window.speechSynthesis.pending && Date.now() - started > readTime) break;
    }
    await this.sleep(150);
  }

  /** Wacht tot de app (de assistent) klaar is met voorlezen. */
  async waitForAppSpeech(maxMs = 30000) {
    if (!canSpeak()) return this.sleep(2500);
    const t0 = Date.now();
    while (!window.speechSynthesis.speaking && Date.now() - t0 < 2500) await this.sleep(100);
    while (window.speechSynthesis.speaking && Date.now() - t0 < maxMs) await this.sleep(150);
    await this.sleep(300);
  }

  async go(path: string) {
    this.check();
    pitchStore.set({ highlight: null, caption: '' });
    this.navigate(path);
    await this.sleep(700);
  }

  async find(target: Target, timeout = 6000): Promise<Element> {
    const t0 = Date.now();
    for (;;) {
      this.check();
      const el = typeof target === 'string' ? document.querySelector(target) : target();
      if (el) return el;
      if (Date.now() - t0 > timeout) throw new Error(`Pitch-demo: element niet gevonden (${String(target)})`);
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  async waitFor(cond: () => boolean, timeout = 8000) {
    const t0 = Date.now();
    while (!cond()) {
      if (Date.now() - t0 > timeout) return;
      await this.sleep(100);
    }
  }

  /** Scrolt naar het element, beweegt de cursor erheen en zet er een rode rand omheen. */
  async point(target: Target, { highlight = true } = {}) {
    const el = await this.find(target);
    pitchStore.set({ highlight: null });
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    await this.sleep(450);
    const r = el.getBoundingClientRect();
    pitchStore.set({
      cursor: { x: r.left + Math.min(r.width / 2, 120), y: r.top + r.height / 2, visible: true, clicking: false },
      highlight: highlight ? el : null,
    });
    await this.sleep(550);
    return el;
  }

  async click(target: Target) {
    const el = (await this.point(target)) as HTMLElement;
    const c = pitchStore.get().cursor;
    pitchStore.set({ cursor: { ...c, clicking: true } });
    await this.sleep(220);
    el.click();
    pitchStore.set({ cursor: { ...pitchStore.get().cursor, clicking: false }, highlight: null });
    await this.sleep(500);
  }

  /** Typt letter voor letter in een (React-)invoerveld. */
  async type(target: Target, text: string, { caption = true } = {}) {
    if (caption) pitchStore.set({ caption: `Typt: “${text}”` });
    const el = (await this.point(target)) as HTMLInputElement | HTMLTextAreaElement;
    el.focus({ preventScroll: true });
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setValue = Object.getOwnPropertyDescriptor(proto, 'value')!.set!;
    for (let i = 1; i <= text.length; i++) {
      setValue.call(el, text.slice(0, i));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      await this.sleep(text[i - 1] === ' ' ? 90 : 55);
    }
    await this.sleep(300);
  }

  clearHighlight() {
    pitchStore.set({ highlight: null });
  }

  hideCursor() {
    pitchStore.set({ highlight: null, cursor: { ...pitchStore.get().cursor, visible: false } });
  }
}

/** Element met een bepaalde tekst, bijvoorbeeld een knop. */
export function byText(selector: string, text: string): () => Element | undefined {
  return () => [...document.querySelectorAll(selector)].find((e) => e.textContent?.includes(text));
}

/** Laatste element dat aan de selector voldoet (bijvoorbeeld het nieuwste antwoord). */
export function last(selector: string): () => Element | undefined {
  return () => {
    const all = document.querySelectorAll(selector);
    return all[all.length - 1];
  };
}
