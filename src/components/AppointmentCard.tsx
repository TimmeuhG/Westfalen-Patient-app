import { appointmentStatusLabel, appointmentTypeLabel, formatDate, formatDateTime, relativeDay } from '../data/format';
import type { Appointment } from '../data/types';
import { Icon } from './Icon';
import { Badge, type BadgeTone } from './ui';

const statusTone: Record<Appointment['status'], BadgeTone> = {
  gepland: 'info',
  onderweg: 'warning',
  afgerond: 'success',
  geannuleerd: 'danger',
};

export function AppointmentCard({ appointment: a, highlight }: { appointment: Appointment; highlight?: boolean }) {
  const rel = a.status === 'gepland' || a.status === 'onderweg' ? relativeDay(a.date) : null;
  return (
    <article
      className={`card appointment${highlight ? ' card-highlight' : ''}`}
      aria-label={appointmentTypeLabel[a.type]}
    >
      <div className="card-top">
        <span className="appointment-type">
          <Icon name={a.type === 'zuurstoflevering' ? 'truck' : 'wrench'} size={28} />
          <h3>{appointmentTypeLabel[a.type]}</h3>
        </span>
        <Badge tone={statusTone[a.status]}>{appointmentStatusLabel[a.status]}</Badge>
      </div>
      <dl className="facts">
        <div>
          <dt>
            <Icon name="calendar" size={20} /> Datum
          </dt>
          <dd>
            {formatDate(a.date)}
            {rel && <span className="rel-day"> ({rel.toLowerCase()})</span>}
          </dd>
        </div>
        {a.status === 'afgerond' ? (
          <div>
            <dt>
              <Icon name="check" size={20} /> Plaatsgevonden
            </dt>
            <dd>{a.completedAt ? formatDateTime(a.completedAt) : 'Afgerond'}</dd>
          </div>
        ) : (
          <div>
            <dt>
              <Icon name="clock" size={20} /> Tijdvak
            </dt>
            <dd>
              {a.timeSlot ? (
                `Tussen ${a.timeSlot.from} en ${a.timeSlot.to} uur`
              ) : (
                <em>Het tijdvak is nog niet bekend</em>
              )}
            </dd>
          </div>
        )}
      </dl>
      {a.description && <p className="card-note">{a.description}</p>}
      {a.status !== 'afgerond' && !a.timeSlot && (
        <p className="card-note subtle">U ontvangt bericht zodra het tijdvak bekend is.</p>
      )}
    </article>
  );
}
