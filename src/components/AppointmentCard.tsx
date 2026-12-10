import { Link } from 'react-router-dom';
import {
  appointmentStatusLabel,
  appointmentTypeLabel,
  formatDate,
  formatDateTime,
  formatExpectedMonth,
  formatTimeSlot,
  formatVisitPlanning,
  capitalize,
  relativeDay,
} from '../data/format';
import { appointmentCategory, type Appointment } from '../data/types';
import { Icon } from './Icon';
import { Badge, type BadgeTone } from './ui';

export const appointmentStatusTone: Record<Appointment['status'], BadgeTone> = {
  gepland: 'info',
  gewijzigd: 'warning',
  onderweg: 'warning',
  afgerond: 'success',
  geannuleerd: 'danger',
};

export function isUpcoming(a: Appointment) {
  return a.status === 'gepland' || a.status === 'gewijzigd' || a.status === 'onderweg';
}

/** Kaart voor een zuurstoflevering. */
export function AppointmentCard({ appointment: a, highlight }: { appointment: Appointment; highlight?: boolean }) {
  const rel = isUpcoming(a) && a.date ? relativeDay(a.date) : null;
  return (
    <article
      className={`card appointment${highlight ? ' card-highlight' : ''}`}
      aria-label={appointmentTypeLabel[a.type]}
    >
      <div className="card-top">
        <span className="appointment-type">
          <Icon name="truck" size={28} />
          <h3>{appointmentTypeLabel[a.type]}</h3>
        </span>
        <Badge tone={appointmentStatusTone[a.status]}>{appointmentStatusLabel[a.status]}</Badge>
      </div>
      <dl className="facts">
        <div>
          <dt>
            <Icon name="calendar" size={20} /> Datum
          </dt>
          <dd>
            {a.date
              ? formatDate(a.date)
              : a.expectedMonth
                ? `Verwacht in ${formatExpectedMonth(a.expectedMonth)}`
                : 'De datum volgt'}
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
            <dd>{a.timeSlot ? capitalize(formatTimeSlot(a.timeSlot)) : <em>Het tijdvak is nog niet bekend</em>}</dd>
          </div>
        )}
      </dl>
      {a.description && <p className="card-note">{a.description}</p>}
    </article>
  );
}

/** Compacte, klikbare kaart voor een monteursbezoek; opent het detailscherm. */
export function VisitCard({ visit: v, highlight }: { visit: Appointment; highlight?: boolean }) {
  const cancelled = v.status === 'geannuleerd';
  return (
    <Link
      to={`/afspraken/${v.id}`}
      className={`card visit-card${highlight ? ' card-highlight' : ''}${cancelled ? ' is-cancelled' : ''}`}
      aria-label={`${appointmentTypeLabel[v.type]}, ${appointmentStatusLabel[v.status]}: ${visitLine(v)}. Bekijk details`}
    >
      <span className="visit-icon" aria-hidden="true">
        <Icon name="tool" size={26} />
      </span>
      <span className="visit-body">
        <span className="visit-head">
          <span className="visit-type">{appointmentTypeLabel[v.type]}</span>
          <Badge tone={appointmentStatusTone[v.status]}>{appointmentStatusLabel[v.status]}</Badge>
        </span>
        <span className={`visit-planning${cancelled ? ' strike' : ''}`}>{visitLine(v)}</span>
        {v.status === 'gewijzigd' && <span className="visit-flag">Nieuwe datum: let op de gewijzigde planning</span>}
      </span>
      <Icon name="chevron-right" className="action-chevron" />
    </Link>
  );
}

export function visitLine(v: Appointment) {
  if (v.status === 'afgerond' && v.completedAt) return `Uitgevoerd op ${formatDateTime(v.completedAt)}`;
  return formatVisitPlanning(v);
}

export function isVisit(a: Appointment) {
  return appointmentCategory(a.type) === 'monteursbezoek';
}
