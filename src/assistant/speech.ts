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

function dutchVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang === 'nl-NL') ?? voices.find((v) => v.lang.startsWith('nl'));
}

/** Leest tekst voor in het Nederlands, iets rustiger dan normaal. */
export function speak(text: string, onEnd?: () => void) {
  if (!canSpeak()) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'nl-NL';
  u.rate = 0.92;
  const voice = dutchVoice();
  if (voice) u.voice = voice;
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  window.speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if (canSpeak()) window.speechSynthesis.cancel();
}
