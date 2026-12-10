import { useState } from 'react';
import { errorMessage, useData } from '../data/DataContext';
import type { Appointment, VisitRating } from '../data/types';
import { Icon } from './Icon';
import { FormError } from './ui';

const options: { rating: VisitRating; label: string; mouth: string }[] = [
  { rating: 'goed', label: 'Goed', mouth: 'M15 27c3 4 15 4 18 0' },
  { rating: 'gaat_wel', label: 'Gaat wel', mouth: 'M16 29h16' },
  { rating: 'niet_goed', label: 'Niet goed', mouth: 'M15 32c3-4 15-4 18 0' },
];

export const ratingLabel: Record<VisitRating, string> = { goed: 'Goed', gaat_wel: 'Gaat wel', niet_goed: 'Niet goed' };

function Face({ rating, size = 56 }: { rating: VisitRating; size?: number }) {
  const o = options.find((x) => x.rating === rating)!;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false" className="face">
      <circle cx="24" cy="24" r="21" fill="currentColor" opacity="0.14" />
      <circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="17" cy="19" r="2.6" fill="currentColor" />
      <circle cx="31" cy="19" r="2.6" fill="currentColor" />
      <path d={o.mouth} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** "Hoe was het bezoek?" met drie grote smileys. Eén tik kiest, een toelichting is niet verplicht. */
export function VisitFeedback({
  visit,
  onDone,
  subtitle,
}: {
  visit: Appointment;
  onDone?: () => void;
  subtitle?: string;
}) {
  const { service, refresh } = useData();
  const [rating, setRating] = useState<VisitRating | null>(null);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(visit.feedback ?? null);
  const headingId = `fb-${visit.id}`;

  if (sent)
    return (
      <section className="card feedback-card feedback-done" aria-labelledby={headingId} role="status">
        <span className={`feedback-face rating-${sent.rating}`}>
          <Face rating={sent.rating} size={48} />
        </span>
        <div>
          <h2 id={headingId} className="h3">
            Bedankt voor uw reactie
          </h2>
          <p>
            U gaf dit bezoek: <strong>{ratingLabel[sent.rating]}</strong>. Daarmee maken wij onze service beter.
          </p>
        </div>
      </section>
    );

  async function send() {
    if (!rating) return;
    setSending(true);
    setError(null);
    try {
      const a = await service.appointments.submitFeedback(visit.id, { rating, comment });
      setSent(a.feedback ?? null);
      refresh();
      onDone?.();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="card feedback-card" aria-labelledby={headingId}>
      <h2 id={headingId} className="h3">
        Hoe was het bezoek?
      </h2>
      {subtitle && <p className="subtle feedback-sub">{subtitle}</p>}
      <div className="feedback-options" role="group" aria-label="Kies wat u van het bezoek vond">
        {options.map((o) => (
          <button
            key={o.rating}
            type="button"
            className={`feedback-option rating-${o.rating}${rating === o.rating ? ' selected' : ''}`}
            aria-pressed={rating === o.rating}
            onClick={() => setRating(o.rating)}
          >
            <Face rating={o.rating} />
            <span>{o.label}</span>
          </button>
        ))}
      </div>
      {rating && (
        <div className="stack-sm">
          <div className="field">
            <label htmlFor={`${headingId}-comment`}>
              {rating === 'goed' ? 'Wilt u nog iets kwijt?' : 'Wat kan beter?'}{' '}
              <span className="optional">(niet verplicht)</span>
            </label>
            <textarea
              id={`${headingId}-comment`}
              rows={3}
              maxLength={500}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>
          <FormError message={error} />
          <button type="button" className="btn btn-primary btn-block" onClick={send} disabled={sending}>
            <Icon name="check" />
            {sending ? 'Bezig met versturen…' : 'Reactie versturen'}
          </button>
        </div>
      )}
    </section>
  );
}
