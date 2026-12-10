import { Link } from 'react-router-dom';
import {
  appointmentStatusLabel,
  appointmentTypeLabel,
  formatDayMonth,
  parseDate,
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

const wdFmt = new Intl.DateTimeFormat('nl-NL', { weekday: 'short' });
const monFmt = new Intl.DateTimeFormat('nl-NL', { month: 'short' });

/** Kalenderblok: weekdag, groot dagnummer en maand. Zonder datum: de verwachte maand. */
export function DateBlock({ date, month, muted }: { date?: string | null; month?: string | null; muted?: boolean }) {
  const cls = `date-block${muted ? ' is-muted' : ''}`;
  if (date) {
    const d = parseDate(date);
    return (
      <span className={cls} aria-hidden="true">
        <span className="date-block-top">{wdFmt.format(d).replace('.', '')}</span>
        <span className="date-block-day">{d.getDate()}</span>
        <span className="date-block-month">{monFmt.format(d).replace('.', '')}</span>
      </span>
    );
  }
  if (month) {
    const [y, m] = month.split('-').map(Number);
    return (
      <span className={cls} aria-hidden="true">
        <span className="date-block-top">rond</span>
        <span className="date-block-day date-block-month-big">{monFmt.format(new Date(y, m - 1, 1)).replace('.', '')}</span>
        <span className="date-block-month">{y}</span>
      </span>
    );
  }
  return (
    <span className={cls} aria-hidden="true">
      <Icon name="calendar" size={30} />
    </span>
  );
}

export function isUpcoming(a: Appointment) {
  return a.status === 'gepland' || a.status === 'gewijzigd' || a.status === 'onderweg';
}

/** Kaart voor een zuurstoflevering. Zelfde opbouw als de bezoekkaart: soort, status, datum groot, tijd eronder. */
export function AppointmentCard({ appointment: a, highlight }: { appointment: Appointment; highlight?: boolean }) {
  const rel = isUpcoming(a) && a.date ? relativeDay(a.date) : null;
  const done = a.status === 'afgerond';
  return (
    <article
      className={`card appt-card${highlight ? ' card-highlight' : ''}`}
      aria-label={appointmentTypeLabel[a.type]}
    >
      <div className="appt-main">
        <DateBlock date={done ? (a.completedAt?.slice(0, 10) ?? a.date) : a.date} month={a.expectedMonth} muted={done} />
        <div className="appt-body">
          <div className="appt-top">
            <span className="appt-kind">
              <Icon name="truck" size={20} />
              <h3>{appointmentTypeLabel[a.type]}</h3>
            </span>
            <Badge tone={appointmentStatusTone[a.status]}>{appointmentStatusLabel[a.status]}</Badge>
          </div>
          {rel && <p className="appt-rel">{capitalize(rel)}</p>}
          <p className="appt-date">
            {done && a.completedAt
              ? `Plaatsgevonden op ${formatDateTime(a.completedAt)}`
              : a.date
                ? formatDayMonth(a.date)
                : a.expectedMonth
                  ? `Verwacht in ${formatExpectedMonth(a.expectedMonth)}`
                  : 'De datum volgt'}
          </p>
        </div>
      </div>
      {!done && (
        <p className="appt-slot">
          <Icon name="clock" size={24} />
          <span>
            {a.timeSlot ? capitalize(formatTimeSlot(a.timeSlot)) : <em>Het tijdvak is nog niet bekend</em>}
          </span>
        </p>
      )}
      {a.description && <p className="card-note">{a.description}</p>}
    </article>
  );
}

/** Klikbare kaart voor een monteursbezoek; opent het detailscherm. */
export function VisitCard({ visit: v, highlight }: { visit: Appointment; highlight?: boolean }) {
  const cancelled = v.status === 'geannuleerd';
  const done = v.status === 'afgerond';
  const rel = isUpcoming(v) && v.date ? relativeDay(v.date) : null;
  const date = done
    ? `Uitgevoerd op ${v.completedAt ? formatDateTime(v.completedAt) : formatDayMonth(v.date ?? '')}`
    : v.date
      ? formatDayMonth(v.date)
      : v.expectedMonth
        ? `Verwacht in ${formatExpectedMonth(v.expectedMonth)}`
        : 'De datum volgt';
  const time = done
    ? null
    : v.timeSlot
      ? `Monteur verwacht ${formatTimeSlot(v.timeSlot)}`
      : v.date
        ? 'De datum staat vast, het tijdvak volgt'
        : 'De precieze datum volgt';
  return (
    <Link
      to={`/afspraken/${v.id}`}
      className={`card appt-card visit-card${highlight ? ' card-highlight' : ''}${cancelled ? ' is-cancelled' : ''}`}
      aria-label={`${appointmentTypeLabel[v.type]}, ${appointmentStatusLabel[v.status]}: ${visitLine(v)}. Bekijk details`}
    >
      <span className="appt-main">
        <DateBlock date={done ? (v.completedAt?.slice(0, 10) ?? v.date) : v.date} month={v.expectedMonth} muted={done || cancelled} />
        <span className="appt-body">
          <span className="appt-top">
            <span className="appt-kind">
              <Icon name="tool" size={20} />
              <span className="appt-kind-label">{appointmentTypeLabel[v.type]}</span>
            </span>
            <Badge tone={appointmentStatusTone[v.status]}>{appointmentStatusLabel[v.status]}</Badge>
          </span>
          {rel && <span className="appt-rel">{capitalize(rel)}</span>}
          <span className={`appt-date${cancelled ? ' strike' : ''}`}>{date}</span>
        </span>
      </span>
      {time && (
        <span className={`appt-slot${cancelled ? ' strike' : ''}${v.timeSlot ? '' : ' is-pending'}`}>
          <Icon name="clock" size={24} />
          <span>{time}</span>
        </span>
      )}
      {v.status === 'gewijzigd' && <span className="visit-flag">Let op: dit bezoek is verplaatst</span>}
      <span className="appt-more">
        Bekijk details
        <Icon name="arrow-right" size={22} />
      </span>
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
