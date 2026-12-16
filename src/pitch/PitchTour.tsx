import { useEffect, useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { canSpeak, setSpeechRateBoost, stopSpeaking } from '../assistant/speech';
import { Icon } from '../components/Icon';
import { Cancelled, CHAPTERS, Director, pitchStore } from './director';
import { runPitch, snapshotSettings } from './pitchScript';

let current: Director | null = null;

const LIVE_URL = 'timmeuhg.github.io/Westfalen-Patient-app';

export function startPitch(navigate: (path: string) => void) {
  current?.cancel();
  const d = new Director((p) => navigate(p));
  current = d;
  const restore = snapshotSettings();
  pitchStore.reset();
  pitchStore.set({ running: true });
  // Verteller en assistent praten tijdens de pitch iets vlotter dan normaal
  setSpeechRateBoost(1.15);
  runPitch(d)
    .then(() => pitchStore.set({ finished: true, caption: '', highlight: null }))
    .catch((e) => {
      if (e instanceof Cancelled) return;
      console.error(e);
      pitchStore.set({ finished: true, caption: '', highlight: null });
    })
    .finally(() => {
      setSpeechRateBoost(1);
      restore();
      if (current === d) current = null;
    });
}

export function stopPitch() {
  current?.cancel();
  current = null;
  setSpeechRateBoost(1);
  if (canSpeak()) window.speechSynthesis.resume();
  stopSpeaking();
  pitchStore.reset();
}

function togglePause() {
  const paused = !pitchStore.get().paused;
  pitchStore.set({ paused });
  if (!canSpeak()) return;
  if (paused) window.speechSynthesis.pause();
  else window.speechSynthesis.resume();
}

function usePitch() {
  return useSyncExternalStore(pitchStore.subscribe, pitchStore.get);
}

/** Rode rand die een element blijft volgen, ook als de pagina scrolt. */
function Highlight({ el }: { el: Element }) {
  const [rect, setRect] = useState<DOMRect>(() => el.getBoundingClientRect());
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      setRect(el.getBoundingClientRect());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [el]);
  const pad = 6;
  return (
    <div
      className="pitch-highlight"
      style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }}
    />
  );
}

/** Laag over de app tijdens de pitch-demo: cursor, markering, ondertitels en bediening. */
export function PitchOverlay() {
  const s = usePitch();
  const navigate = useNavigate();

  useEffect(() => {
    if (!s.running) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') stopPitch();
      if (e.key === ' ' && !s.finished) {
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [s.running, s.finished]);

  if (!s.running) return null;

  return (
    <div className="pitch-layer" aria-live="polite">
      {s.highlight && <Highlight el={s.highlight} />}
      {s.cursor.visible && (
        <div
          className={`pitch-cursor${s.cursor.clicking ? ' is-clicking' : ''}`}
          style={{ transform: `translate(${s.cursor.x}px, ${s.cursor.y}px)` }}
          aria-hidden="true"
        >
          <svg width="34" height="34" viewBox="0 0 24 24">
            <path d="M4 2l15 11.5-6.6.9 3.9 7.3-2.9 1.5-3.9-7.4L4 20z" fill="#111418" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
          <span className="pitch-ripple" />
        </div>
      )}

      {s.finished ? (
        <div className="pitch-end" role="dialog" aria-label="Einde van de pitch-demo">
          <p className="pitch-end-kicker">Westfalen Patiëntenapp</p>
          <h2>Probeer het zelf</h2>
          <p className="pitch-end-url">{LIVE_URL}</p>
          <div className="button-row">
            <button type="button" className="btn btn-primary" onClick={() => startPitch(navigate)}>
              <Icon name="refresh" />
              Opnieuw afspelen
            </button>
            <button type="button" className="btn btn-secondary" onClick={stopPitch}>
              Zelf rondkijken
            </button>
          </div>
        </div>
      ) : (
        <div className="pitch-bar">
          <ol className="pitch-chapters" aria-label="Onderdelen">
            {CHAPTERS.map((c, i) => (
              <li key={c} className={i === s.chapter ? 'is-current' : i < s.chapter ? 'is-done' : undefined}>
                {c}
              </li>
            ))}
          </ol>
          <p className="pitch-caption">{s.caption}</p>
          <div className="pitch-controls">
            <button type="button" onClick={togglePause} aria-pressed={s.paused}>
              <Icon name={s.paused ? 'arrow-right' : 'stop'} size={20} />
              {s.paused ? 'Verder' : 'Pauze'}
            </button>
            <button type="button" onClick={stopPitch}>
              <Icon name="x" size={20} />
              Stoppen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Startpagina van de pitch-demo (#/pitch). De klik op Start is nodig: browsers spreken pas na een klik. */
export function PitchLanding() {
  const navigate = useNavigate();
  return (
    <div className="pitch-landing">
      <div className="pitch-landing-box">
        <span className="brand-mark" aria-hidden="true">
          W
        </span>
        <h1>Pitch-demo</h1>
        <p className="pitch-landing-intro">
          De app klikt zichzelf in ongeveer twee minuten door de belangrijkste onderdelen. Een verteller legt uit wat er
          gebeurt; de digitale assistent spreekt met een eigen stem.
        </p>
        <ul className="pitch-landing-list">
          <li>Zet het geluid aan.</li>
          <li>Gebruik Microsoft Edge voor de meest natuurlijke stem.</li>
          <li>Spatiebalk = pauze, Esc = stoppen.</li>
        </ul>
        <button type="button" className="btn btn-primary btn-block" onClick={() => startPitch(navigate)}>
          <Icon name="speaker" />
          Start de pitch-demo
        </button>
        <button type="button" className="btn btn-ghost btn-block" onClick={() => navigate('/')}>
          Naar de app zonder demo
        </button>
      </div>
    </div>
  );
}
