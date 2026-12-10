import { useParams } from 'react-router-dom';
import { appointmentStatusTone, DateBlock } from '../components/AppointmentCard';
import { Icon } from '../components/Icon';
import { VisitFeedback } from '../components/VisitFeedback';
import { Badge, CallButton, ErrorState, InfoNote, Loading, PageHeader } from '../components/ui';
import { useAsync } from '../data/DataContext';
import {
  appointmentStatusLabel,
  appointmentTypeLabel,
  capitalize,
  formatDateTime,
  formatDayMonth,
  formatExpectedMonth,
  formatTimeSlot,
  formatVisitPlanning,
  relativeDay,
} from '../data/format';

export function VisitDetailScreen() {
  const { id = '' } = useParams();
  const visit = useAsync((s) => s.appointments.getAppointment(id), [id]);
  const devices = useAsync((s) => s.devices.listDevices());

  if (visit.loading) return <Loading />;
  if (visit.error || !visit.data)
    return (
      <div className="stack">
        <PageHeader title="Monteursbezoek" back="/afspraken" />
        <ErrorState message={visit.error ?? 'Deze afspraak is niet gevonden.'} onRetry={visit.reload} />
      </div>
    );

  const v = visit.data;
  const device = devices.data?.find((d) => d.id === v.deviceId);
  const cancelled = v.status === 'geannuleerd';
  const done = v.status === 'afgerond';
  const rel = !done && !cancelled && v.date ? relativeDay(v.date) : null;

  return (
    <div className="stack">
      <PageHeader title={appointmentTypeLabel[v.type]} back="/afspraken" />

      <div className="visit-status-row">
        <Badge tone={appointmentStatusTone[v.status]}>{appointmentStatusLabel[v.status]}</Badge>
        <span className="subtle">Monteursbezoek</span>
      </div>

      {cancelled && (
        <div className="notice notice-error" role="status">
          <Icon name="x" size={28} />
          <div>
            <p className="notice-title">Dit bezoek is geannuleerd</p>
            <p>{v.cancellationNote ?? 'De monteur komt niet op deze datum. Heeft u vragen? Bel ons.'}</p>
          </div>
        </div>
      )}

      {v.status === 'gewijzigd' && v.previous && (
        <div className="notice notice-warning" role="status">
          <Icon name="alert" size={28} />
          <div>
            <p className="notice-title">Dit bezoek is verplaatst</p>
            <p>
              Eerder gepland:{' '}
              <span className="strike">
                {v.previous.date ? formatVisitPlanning({ ...v.previous, expectedMonth: null }) : 'onbekend'}
              </span>
              <br />
              De nieuwe planning ziet u hieronder.
            </p>
          </div>
        </div>
      )}

      <section className="card stack-sm" aria-labelledby="planning-heading">
        <div className="visit-hero">
          <DateBlock
            date={done ? (v.completedAt?.slice(0, 10) ?? v.date) : v.date}
            month={v.expectedMonth}
            muted={done || cancelled}
          />
          <div>
            <h2 id="planning-heading" className="h3">
              {done ? 'Uitgevoerd' : 'Wanneer komt de monteur?'}
            </h2>
            {rel && <p className="appt-rel">{rel}</p>}
          </div>
        </div>
        <dl className="facts">
          {done ? (
            <div>
              <dt>
                <Icon name="check" size={20} /> Uitgevoerd op
              </dt>
              <dd>{v.completedAt ? formatDateTime(v.completedAt) : 'Afgerond'}</dd>
            </div>
          ) : (
            <>
              <div>
                <dt>
                  <Icon name="calendar" size={20} /> Geplande datum
                </dt>
                <dd className={cancelled ? 'strike' : undefined}>
                  {v.date
                    ? formatDayMonth(v.date)
                    : v.expectedMonth
                      ? `Verwacht in ${formatExpectedMonth(v.expectedMonth)} · de datum volgt`
                      : 'De datum volgt'}
                </dd>
              </div>
              <div>
                <dt>
                  <Icon name="clock" size={20} /> Verwachte aankomsttijd
                </dt>
                <dd className={cancelled ? 'strike' : undefined}>
                  {v.timeSlot ? (
                    capitalize(formatTimeSlot(v.timeSlot))
                  ) : v.date ? (
                    <em>Het tijdvak volgt</em>
                  ) : (
                    <em>Volgt zodra de datum bekend is</em>
                  )}
                </dd>
              </div>
            </>
          )}
          {v.visitAddress && (
            <div>
              <dt>
                <Icon name="pin" size={20} /> Bezoekadres
              </dt>
              <dd>
                {v.visitAddress.street}
                <br />
                {v.visitAddress.postalCode} {v.visitAddress.city}
              </dd>
            </div>
          )}
          {device && (
            <div>
              <dt>
                <Icon name="device" size={20} /> Apparaat
              </dt>
              <dd>
                {device.name}
                <br />
                <span className="subtle">
                  Serienummer <span className="mono">{device.serialNumber}</span>
                </span>
              </dd>
            </div>
          )}
        </dl>
        {!done && !cancelled && (
          <InfoNote>
            <p>
              {v.timeSlot
                ? 'De datum staat vast. Het tijdvak is een verwachting: de monteur kan iets eerder of later komen, bijvoorbeeld door drukte onderweg.'
                : v.date
                  ? 'De datum staat vast. Het tijdvak plannen wij later in; u ziet het hier zodra het bekend is.'
                  : 'Wij plannen dit bezoek in deze periode in. U ziet de datum en het tijdvak hier zodra die bekend zijn.'}
            </p>
          </InfoNote>
        )}
      </section>

      {v.description && (
        <section className="card stack-sm" aria-labelledby="what-heading">
          <h2 id="what-heading" className="h3">
            Wat doet de monteur?
          </h2>
          <p>{v.description}</p>
        </section>
      )}

      {done && <VisitFeedback visit={v} />}

      <section className="card call-card" aria-labelledby="visit-call-heading">
        <h2 id="visit-call-heading" className="h3">
          Vragen over dit bezoek?
        </h2>
        <p>Komt het u niet uit, of heeft u een vraag? Bel ons, wij helpen u graag.</p>
        <CallButton block />
      </section>
    </div>
  );
}
