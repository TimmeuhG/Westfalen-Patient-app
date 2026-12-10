import { useState, type FormEvent } from 'react';
import { Icon } from '../components/Icon';
import {
  Badge,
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
import type { ContactQuestion, ContactSubject } from '../data/types';
import { QUESTION_MAX, validateQuestion } from '../data/validation';

const subjects: ContactSubject[] = ['levering', 'apparatuur', 'onderhoud', 'accessoires', 'overig'];

export function ContactScreen() {
  const { service, refresh } = useData();
  const questions = useAsync((s) => s.contact.listQuestions());
  const [subject, setSubject] = useState<ContactSubject | ''>('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<{ subject?: string | null; message?: string | null }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<ContactQuestion | null>(null);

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
      const q = await service.contact.submitQuestion({ subject, message });
      setSent(q);
      setSubject('');
      setMessage('');
      refresh();
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="stack">
      <PageHeader title="Contact" back="/" />

      <section className="card call-card" aria-labelledby="call-heading">
        <h2 id="call-heading">Bel ons</h2>
        <p>Heeft u spoed of een probleem met uw zuurstof? Bel ons dan direct.</p>
        <a href={`tel:${config.contactPhoneTel}`} className="btn btn-call btn-block">
          <Icon name="phone" size={28} />
          Bel {config.contactPhoneDisplay}
        </a>
        <p className="subtle">{config.contactHours}</p>
      </section>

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
            <p>Wij nemen binnen 2 werkdagen contact met u op.</p>
            <button type="button" className="btn btn-secondary" onClick={() => setSent(null)}>
              Nog een vraag stellen
            </button>
          </Success>
        ) : (
          <form className="card stack-sm" onSubmit={onSubmit} noValidate>
            <FormError message={submitError} />
            <fieldset
              className={`radio-group${errors.subject ? ' field-invalid' : ''}`}
              aria-describedby={errors.subject ? 'subject-error' : undefined}
            >
              <legend>Waar gaat uw vraag over?</legend>
              {subjects.map((s) => (
                <label key={s} className={subject === s ? 'selected' : undefined}>
                  <input
                    type="radio"
                    name="subject"
                    value={s}
                    checked={subject === s}
                    onChange={() => {
                      setSubject(s);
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
            <button type="submit" className="btn btn-primary btn-block" disabled={sending}>
              <Icon name="mail" />
              {sending ? 'Bezig met versturen…' : 'Vraag versturen'}
            </button>
          </form>
        )}
      </section>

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
              <Badge tone={q.status === 'beantwoord' ? 'success' : 'info'}>
                {q.status === 'beantwoord' ? 'Beantwoord' : 'Ontvangen'}
              </Badge>
            </div>
            <p className="quote">{q.message}</p>
            <p className="subtle">
              Verstuurd op {formatDateTime(q.createdAt)} · nr. {q.reference}
            </p>
          </article>
        ))}
      </section>
    </div>
  );
}
