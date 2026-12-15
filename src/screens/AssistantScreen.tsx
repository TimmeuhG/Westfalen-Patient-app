import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { createAssistant, SUGGESTED_QUESTIONS, type AssistantAnswer } from '../assistant/Assistant';
import { canSpeak, preferredVoiceName, setPreferredVoiceName, speak, stopSpeaking, useDutchVoices, voiceScore } from '../assistant/speech';
import { Icon } from '../components/Icon';
import { MicButton } from '../components/MicButton';
import { PageHeader, ProductImage } from '../components/ui';
import { config } from '../config';
import { useData } from '../data/DataContext';

interface ChatItem {
  id: string;
  from: 'patient' | 'assistent';
  text: string;
  answer?: AssistantAnswer;
}

const HISTORY_KEY = 'westfalen-assistent-gesprek';
const VOICE_KEY = 'westfalen-assistent-voorlezen';

function loadHistory(): ChatItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? (JSON.parse(raw) as ChatItem[]) : [];
  } catch {
    return [];
  }
}

/** Tekst om voor te lezen: antwoord plus de punten van het lijstje. */
function spokenText(a: AssistantAnswer) {
  return [a.text, ...(a.bullets ?? [])].join(' ');
}

export function AssistantScreen() {
  const { service } = useData();
  const assistant = useMemo(() => createAssistant(service), [service]);
  const [items, setItems] = useState<ChatItem[]>(loadHistory);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [readAloud, setReadAloud] = useState(() => canSpeak() && localStorage.getItem(VOICE_KEY) !== 'uit');
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(-30)));
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [items, thinking]);

  useEffect(() => () => stopSpeaking(), []);

  function readOut(item: ChatItem) {
    if (!item.answer) return;
    if (speakingId === item.id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(item.id);
    speak(spokenText(item.answer), () => setSpeakingId((s) => (s === item.id ? null : s)));
  }

  async function ask(question: string) {
    const text = question.trim();
    if (!text || thinking) return;
    setInput('');
    const mine: ChatItem = { id: crypto.randomUUID(), from: 'patient', text };
    setItems((list) => [...list, mine]);
    setThinking(true);
    let answer: AssistantAnswer;
    try {
      // Korte pauze, zodat de patiënt ziet dat er wordt nagedacht.
      [answer] = await Promise.all([assistant.ask(text), new Promise((r) => setTimeout(r, 700))]);
    } catch {
      answer = {
        text: 'Het lukt nu niet om uw gegevens op te halen. Probeer het later opnieuw of bel ons.',
        urgency: 'normaal',
        actions: [{ label: `Bel ${config.contactPhoneDisplay}`, href: `tel:${config.contactPhoneTel}`, kind: 'call' }],
      };
    }
    const reply: ChatItem = { id: crypto.randomUUID(), from: 'assistent', text: answer.text, answer };
    setItems((list) => [...list, reply]);
    setThinking(false);
    if (readAloud || answer.urgency === 'acuut') {
      setSpeakingId(reply.id);
      speak(spokenText(answer), () => setSpeakingId((s) => (s === reply.id ? null : s)));
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(input);
  }

  function toggleReadAloud() {
    const next = !readAloud;
    setReadAloud(next);
    localStorage.setItem(VOICE_KEY, next ? 'aan' : 'uit');
    if (!next) {
      stopSpeaking();
      setSpeakingId(null);
    }
  }

  function clear() {
    stopSpeaking();
    setItems([]);
    inputRef.current?.focus();
  }

  return (
    <div className="stack assistant">
      <PageHeader
        title="Vraag het Westfalen"
        back="/"
        intro="Stel uw vraag in gewone taal. U kunt typen of op de microfoon drukken en praten."
      />

      <div className="assistant-tools">
        {canSpeak() && (
          <label className="checkbox">
            <input type="checkbox" checked={readAloud} onChange={toggleReadAloud} />
            <span>Antwoorden voorlezen</span>
          </label>
        )}
        {items.length > 0 && (
          <button type="button" className="btn btn-ghost btn-small" onClick={clear}>
            <Icon name="refresh" size={20} />
            Nieuw gesprek
          </button>
        )}
      </div>

      {readAloud && <VoicePicker />}

      <section className="chat" aria-label="Gesprek met de assistent" aria-live="polite">
        <div className="chat-bubble chat-assistent">
          <span className="chat-avatar" aria-hidden="true">
            <Icon name="sparkle" size={22} />
          </span>
          <div>
            <p>Waar kan ik u mee helpen? Ik weet wanneer uw zuurstof komt, wanneer de monteur komt en welke accessoires bij uw apparaat passen.</p>
          </div>
        </div>

        {items.map((item) =>
          item.from === 'patient' ? (
            <div key={item.id} className="chat-bubble chat-patient">
              <p>
                <span className="sr-only">U vroeg: </span>
                {item.text}
              </p>
            </div>
          ) : (
            <AnswerBubble
              key={item.id}
              answer={item.answer!}
              speaking={speakingId === item.id}
              onReadOut={() => readOut(item)}
            />
          ),
        )}

        {thinking && (
          <div className="chat-bubble chat-assistent" role="status">
            <span className="chat-avatar" aria-hidden="true">
              <Icon name="sparkle" size={22} />
            </span>
            <p className="chat-thinking">
              <span className="dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              Even kijken…
            </p>
          </div>
        )}
        <div ref={endRef} />
      </section>

      {items.length === 0 && (
        <section aria-labelledby="suggest-heading" className="stack-sm">
          <h2 id="suggest-heading" className="h3">
            U kunt bijvoorbeeld vragen:
          </h2>
          <div className="chips">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button key={q} type="button" className="chip" onClick={() => void ask(q)}>
                {q}
              </button>
            ))}
          </div>
        </section>
      )}

      <form className="card ask-form" onSubmit={onSubmit} aria-label="Vraag stellen aan de assistent">
        <label htmlFor="assistantInput" className="ask-label">
          Uw vraag
        </label>
        <div className="ask-row">
          <input
            id="assistantInput"
            ref={inputRef}
            type="text"
            value={input}
            autoComplete="off"
            placeholder="Bijvoorbeeld: wanneer komt mijn zuurstof?"
            onChange={(e) => setInput(e.target.value)}
          />
        </div>
        <div className="button-row">
          <button type="submit" className="btn btn-primary" disabled={!input.trim() || thinking}>
            <Icon name="send" />
            Vraag stellen
          </button>
          <MicButton
            label="Inspreken"
            onText={(text, final) => {
              setInput(text);
              if (final) void ask(text);
            }}
          />
        </div>
      </form>

      <p className="subtle assistant-disclaimer">
        Dit is een digitale assistent. Hij geeft geen medisch advies. Bij spoed belt u ons, bij nood belt u 112.
      </p>
    </div>
  );
}

function AnswerBubble({ answer, speaking, onReadOut }: { answer: AssistantAnswer; speaking: boolean; onReadOut: () => void }) {
  return (
    <div className={`chat-bubble chat-assistent chat-${answer.urgency}`}>
      <span className="chat-avatar" aria-hidden="true">
        <Icon name={answer.urgency === 'normaal' ? 'sparkle' : 'alert'} size={22} />
      </span>
      <div className="stack-sm">
        <p>{answer.text}</p>
        {answer.bullets && (
          <ul className="chat-list">
            {answer.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        )}
        {answer.products && answer.products.length > 0 && (
          <ul className="chat-products">
            {answer.products.map((p) => (
              <li key={p.to}>
                <Link to={p.to} className="chat-product">
                  <ProductImage image={p.image} size="sm" />
                  <span>
                    <strong>{p.name}</strong>
                    <span className="subtle option-sub">Voor uw {p.deviceName.toLowerCase()}</span>
                  </span>
                  <Icon name="arrow-right" size={20} />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {answer.actions.length > 0 && (
          <div className="button-row">
            {answer.actions.map((a) =>
              a.to ? (
                <Link key={a.label} to={a.to} className={`btn btn-${a.kind ?? 'secondary'}`}>
                  {a.label}
                  <Icon name="arrow-right" size={20} />
                </Link>
              ) : (
                <a key={a.label} href={a.href} className={`btn btn-${a.kind ?? 'secondary'}`}>
                  <Icon name="phone" />
                  {a.label}
                </a>
              ),
            )}
          </div>
        )}
        {canSpeak() && (
          <button type="button" className="btn btn-ghost btn-small read-out" aria-pressed={speaking} onClick={onReadOut}>
            <Icon name={speaking ? 'stop' : 'speaker'} size={20} />
            {speaking ? 'Stop voorlezen' : 'Lees voor'}
          </button>
        )}
      </div>
    </div>
  );
}

/** Keuze van de voorleesstem. De beste stem van het apparaat staat bovenaan en is standaard gekozen. */
function VoicePicker() {
  const voices = useDutchVoices();
  const [name, setName] = useState<string>(() => preferredVoiceName() ?? '');
  if (voices.length === 0) return null;
  const current = voices.find((v) => v.name === name) ?? voices[0];
  const natural = voiceScore(voices[0]) >= 50;
  return (
    <div className="voice-picker">
      <div className="field">
        <label htmlFor="voiceSelect">Stem</label>
        <select
          id="voiceSelect"
          value={current.name}
          onChange={(e) => {
            setName(e.target.value);
            setPreferredVoiceName(e.target.value === voices[0].name ? null : e.target.value);
            speak('Goedemiddag, ik ben de assistent van Westfalen Medical. Waarmee kan ik u helpen?');
          }}
        >
          {voices.map((v, i) => (
            <option key={v.name} value={v.name}>
              {v.name.replace(/^(Microsoft|Google)\s+/, '').replace(/\s*-\s*Dutch.*$/, '')}
              {i === 0 ? ' (aanbevolen)' : ''}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        className="btn btn-secondary btn-small"
        onClick={() => speak('Goedemiddag, ik ben de assistent van Westfalen Medical. Waarmee kan ik u helpen?')}
      >
        <Icon name="speaker" size={20} />
        Probeer stem
      </button>
      {!natural && (
        <p className="subtle voice-tip">
          Tip: in Microsoft Edge en Google Chrome klinkt de stem natuurlijker dan in andere browsers.
        </p>
      )}
    </div>
  );
}
