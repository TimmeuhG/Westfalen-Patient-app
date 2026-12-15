import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { triage } from '../assistant/triage';
import { Icon } from '../components/Icon';
import { MicButton } from '../components/MicButton';
import { UrgencyNotice } from '../components/UrgencyNotice';
import { PhotoPicker } from '../components/PhotoPicker';
import {
  Badge,
  CallButton,
  describedBy,
  EmptyState,
  ErrorState,
  Field,
  FormError,
  InfoNote,
  Loading,
  PageHeader,
  Success,
} from '../components/ui';
import { config } from '../config';
import { errorMessage, useAsync, useData } from '../data/DataContext';
import { contactSubjectLabel, formatDateTime } from '../data/format';
import type { CallbackRequest, ContactQuestion, ContactSubject, DayPart, Urgency } from '../data/types';
import { QUESTION_MAX, validatePhone, validateQuestion } from '../data/validation';

const subjects: ContactSubject[] = ['levering', 'apparatuur', 'onderhoud', 'accessoires', 'overig'];

export function ContactScreen() {
  const { service, refresh } = useData();
  const questions = useAsync((s) => s.contact.listQuestions());
  const [subject, setSubject] = useState<ContactSubject | ''>('');
  /** Wie koos het onderwerp: de patiënt zelf, of de slimme assistent op basis van de tekst */
  const [subjectSource, setSubjectSource] = useState<'user' | 'ai' | null>(null);
  const [message, setMessage] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ subject?: string | null; message?: string | null }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<ContactQuestion | null>(null);

  // Slimme triage: onderwerp en urgentie volgen uit de tekst zodra die lang genoeg is.
  const t = useMemo(() => (message.trim().length >= 10 ? triage(message) : null), [message]);
  useEffect(() => {
    if (subjectSource === 'user') return;
    if (t?.subject) {
      setSubject(t.subject);
      setSubjectSource('ai');
      setErrors((er) => ({ ...er, subject: null }));
    } else if (!t && subjectSource === 'ai') {
      setSubject('');
      setSubjectSource(null);
    }
  }, [t, subjectSource]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next = {
      subject: subject ? null : 'Kies waar uw vraag over gaat.',
      message: validateQuestion(message),
    };
    setErrors(next);
    if (next.subject || next.message || !subject) return;
    setSending(true);
    setSubmitError(null);
    try {
      const q = await service.contact.submitQuestion({
        subject,
        message,
        photo,
        urgency: t?.urgency ?? 'normaal',
        subjectSuggested: subjectSource === 'ai',
      });
      setSent(q);
      setSubject('');
      setSubjectSource(null);
      setMessage('');
      setPhoto(null);
      refresh();
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="stack">
      <PageHeader
        title="Contact"
        back="/"
        intro="Wij helpen u graag verder. Bel ons, of stel uw vraag via het formulier."
      />

      <Link to="/assistent" className="assistant-banner assistant-banner-small">
        <span className="assistant-banner-icon" aria-hidden="true">
          <Icon name="sparkle" size={26} />
        </span>
        <span className="assistant-banner-text">
          <span className="assistant-banner-title">Direct antwoord?</span>
          <span className="assistant-banner-hint">Vraag het de digitale assistent</span>
        </span>
        <Icon name="arrow-right" size={24} />
      </Link>

      <section className="card call-card" aria-labelledby="call-heading">
        <h2 id="call-heading">Bel ons</h2>
        <p>Heeft u spoed of een probleem met uw zuurstof? Bel ons dan direct.</p>
        <CallButton block />
        <p className="subtle">{config.contactHours}</p>
      </section>

      <CallbackSection />

      <section className="stack-sm" aria-labelledby="form-heading">
        <h2 id="form-heading">Stel een vraag</h2>
        <InfoNote>
          <p>
            Dit formulier is voor vragen <strong>die kunnen wachten</strong>. Wij reageren binnen 2 werkdagen. Bij spoed
            belt u ons.
          </p>
        </InfoNote>

        {sent ? (
          <Success title="Bedankt, wij hebben uw vraag ontvangen">
            <p>
              Onderwerp: <strong>{contactSubjectLabel[sent.subject]}</strong>
              <br />
              Ontvangstnummer: <strong className="mono">{sent.reference}</strong>
            </p>
            {sent.urgency && sent.urgency !== 'normaal' ? (
              <p>
                Wij hebben uw vraag <strong>met voorrang</strong> doorgezet. Kan het niet wachten? Bel ons dan direct.
              </p>
            ) : (
              <p>Wij nemen binnen 2 werkdagen contact met u op.</p>
            )}
            <button type="button" className="btn btn-secondary" onClick={() => setSent(null)}>
              Nog een vraag stellen
            </button>
          </Success>
        ) : (
          <form className="card stack-sm" onSubmit={onSubmit} noValidate>
            <FormError message={submitError} />
            <Field
              id="message"
              label="Uw vraag"
              hint={`Beschrijf kort uw vraag. Maximaal ${QUESTION_MAX} tekens.`}
              error={errors.message}
            >
              <textarea
                id="message"
                rows={5}
                value={message}
                maxLength={QUESTION_MAX + 50}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (errors.message) setErrors((er) => ({ ...er, message: null }));
                }}
                aria-invalid={!!errors.message}
                aria-describedby={describedBy('message', true, errors.message)}
              />
            </Field>
            <div className="button-row">
              <MicButton
                label="Inspreken"
                onText={(text) => {
                  setMessage(text);
                  if (errors.message) setErrors((er) => ({ ...er, message: null }));
                }}
              />
            </div>
            {t && <TriageHint urgency={t.urgency} reason={t.reason} />}
            <fieldset
              className={`radio-group${errors.subject ? ' field-invalid' : ''}`}
              aria-describedby={errors.subject ? 'subject-error' : undefined}
            >
              <legend>Waar gaat uw vraag over?</legend>
              {subjectSource === 'ai' && subject && (
                <p className="ai-hint" role="status">
                  <Icon name="sparkle" size={20} />
                  Automatisch gekozen op basis van uw vraag. Klopt het niet? Kies een ander onderwerp.
                </p>
              )}
              {subjects.map((s) => (
                <label key={s} className={subject === s ? 'selected' : undefined}>
                  <input
                    type="radio"
                    name="subject"
                    value={s}
                    checked={subject === s}
                    onChange={() => {
                      setSubject(s);
                      setSubjectSource('user');
                      setErrors((er) => ({ ...er, subject: null }));
                    }}
                  />
                  {contactSubjectLabel[s]}
                </label>
              ))}
              {errors.subject && (
                <p className="field-error" id="subject-error">
                  <Icon name="alert" size={20} />
                  {errors.subject}
                </p>
              )}
            </fieldset>
            <PhotoPicker
              id="questionPhoto"
              label="Foto toevoegen"
              hint="Bijvoorbeeld van het apparaat, een melding op het display of een kapot onderdeel."
              value={photo}
              onChange={setPhoto}
            />
            <button type="submit" className="btn btn-primary btn-block" disabled={sending}>
              <Icon name="mail" />
              {sending ? 'Bezig met versturen…' : 'Vraag versturen'}
            </button>
          </form>
        )}
      </section>

      <DeathReportLink />

      <section className="stack-sm" aria-labelledby="sent-heading">
        <h2 id="sent-heading">Uw verstuurde vragen</h2>
        {questions.loading && <Loading />}
        {questions.error && <ErrorState message={questions.error} onRetry={questions.reload} />}
        {questions.data && questions.data.length === 0 && (
          <EmptyState icon="chat" title="U heeft nog geen vragen gestuurd" />
        )}
        {questions.data?.map((q) => (
          <article key={q.id} className="card" aria-label={`Vraag ${q.reference}`}>
            <div className="card-top">
              <h3>{contactSubjectLabel[q.subject]}</h3>
              <span className="badge-row">
                {q.urgency === 'spoed' && <Badge tone="warning">Voorrang</Badge>}
                {q.urgency === 'acuut' && <Badge tone="danger">Acuut</Badge>}
                <Badge tone={q.status === 'beantwoord' ? 'success' : 'info'}>
                  {q.status === 'beantwoord' ? 'Beantwoord' : 'Ontvangen'}
                </Badge>
              </span>
            </div>
            <p className="quote">{q.message}</p>
            {q.photo && <img className="photo-thumb" src={q.photo} alt="Meegestuurde foto" />}
            <p className="subtle">
              Verstuurd op {formatDateTime(q.createdAt)} · nr. {q.reference}
            </p>
          </article>
        ))}
      </section>
    </div>
  );
}

const dayPartLabel: Record<DayPart, string> = { ochtend: "'s ochtends (9.00 tot 12.00 uur)", middag: "'s middags (13.00 tot 17.00 uur)" };

/** Terugbelverzoek: voor wie liever niet zelf belt of in de wacht staat. */
function CallbackSection() {
  const { service, refresh } = useData();
  const patient = useAsync((s) => s.patient.getPatient());
  const callbacks = useAsync((s) => s.contact.listCallbacks());
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState<string | null>(null);
  const [dayPart, setDayPart] = useState<DayPart>('ochtend');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const pending: CallbackRequest | undefined = callbacks.data?.find((c) => c.status === 'ontvangen');
  const phoneValue = phone ?? patient.data?.phone ?? '';

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const pe = validatePhone(phoneValue);
    setPhoneError(pe);
    if (pe) return;
    setSending(true);
    setError(null);
    try {
      await service.contact.requestCallback({ phone: phoneValue, dayPart });
      setOpen(false);
      refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="card stack-sm" aria-labelledby="callback-heading">
      <h2 id="callback-heading">Liever teruggebeld?</h2>
      {pending ? (
        <Success title="Wij bellen u terug">
          <p>
            Wij bellen u op <strong>{pending.phone}</strong>, {dayPartLabel[pending.dayPart]}.
            <br />
            Ontvangstnummer: <strong className="mono">{pending.reference}</strong>
          </p>
          <p>Houd uw telefoon bij de hand. Bij spoed belt u ons zelf.</p>
        </Success>
      ) : !open ? (
        <>
          <p>Wilt u niet in de wacht staan? Vraag of wij u terugbellen.</p>
          <button type="button" className="btn btn-secondary btn-block" onClick={() => setOpen(true)}>
            <Icon name="phone" />
            Bel mij terug
          </button>
        </>
      ) : (
        <form className="stack-sm" onSubmit={onSubmit} noValidate aria-label="Terugbelverzoek">
          <FormError message={error} />
          <Field id="callbackPhone" label="Op welk nummer kunnen wij u bellen?" error={phoneError}>
            <input
              id="callbackPhone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phoneValue}
              onChange={(e) => {
                setPhone(e.target.value);
                if (phoneError) setPhoneError(null);
              }}
              aria-invalid={!!phoneError}
              aria-describedby={describedBy('callbackPhone', false, phoneError)}
            />
          </Field>
          <fieldset className="radio-group">
            <legend>Wanneer komt het u het best uit?</legend>
            {(['ochtend', 'middag'] as DayPart[]).map((d) => (
              <label key={d} className={dayPart === d ? 'selected' : undefined}>
                <input type="radio" name="dayPart" checked={dayPart === d} onChange={() => setDayPart(d)} />
                {d === 'ochtend' ? 'Ochtend, 9.00 tot 12.00 uur' : 'Middag, 13.00 tot 17.00 uur'}
              </label>
            ))}
          </fieldset>
          <div className="button-row">
            <button type="submit" className="btn btn-primary" disabled={sending}>
              <Icon name="check" />
              {sending ? 'Bezig met versturen…' : 'Verstuur terugbelverzoek'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)} disabled={sending}>
              Annuleren
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

/** Rustige ingang voor naasten om een overlijden te melden, met status als er al een melding loopt. */
export function DeathReportLink() {
  const reports = useAsync((s) => s.patient.listDeathReports());
  const open = reports.data?.find((r) => r.status !== 'afgehandeld');
  return (
    <section className="card death-link" aria-labelledby="death-link-heading">
      <span className="death-link-icon" aria-hidden="true">
        <Icon name="heart" size={26} />
      </span>
      <div className="stack-sm">
        <h2 id="death-link-heading" className="h3">
          Een overlijden melden
        </h2>
        <p className="subtle">
          {open
            ? `Uw melding is ontvangen (nr. ${open.reference}). Bekijk hier de status.`
            : 'Is uw naaste overleden? Hier kunt u dat aan ons doorgeven, met de overlijdensakte.'}
        </p>
        <Link to="/overlijden-melden" className="text-link">
          {open ? 'Status bekijken' : 'Overlijden melden'}
          <Icon name="arrow-right" size={20} />
        </Link>
      </div>
    </section>
  );
}

/** Uitkomst van de slimme triage onder het tekstveld. */
function TriageHint({ urgency, reason }: { urgency: Urgency; reason: string | null }) {
  if (urgency !== 'normaal') return <UrgencyNotice urgency={urgency} reason={reason} />;
  if (!reason) return null;
  return (
    <p className="ai-hint ai-hint-ok" role="status">
      <Icon name="check" size={20} />
      {reason}
    </p>
  );
}
