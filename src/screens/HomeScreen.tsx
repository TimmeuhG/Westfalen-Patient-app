import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppointmentCard, isUpcoming, isVisit, VisitCard } from '../components/AppointmentCard';
import { Icon } from '../components/Icon';
import { VisitFeedback } from '../components/VisitFeedback';
import { appointmentTypeLabel, daysFromToday, formatDayMonth } from '../data/format';
import { CallButton, EmptyState, ErrorState, Loading } from '../components/ui';
import { useAsync } from '../data/DataContext';

function greeting() {
  const h = new Date().getHours();
  if (h < 6) return 'Goedenacht';
  if (h < 12) return 'Goedemorgen';
  if (h < 18) return 'Goedemiddag';
  return 'Goedenavond';
}

export function HomeScreen() {
  const patient = useAsync((s) => s.patient.getPatient());
  const appts = useAsync((s) => s.appointments.listAppointments());

  const upcoming = appts.data?.filter(isUpcoming) ?? [];
  const nextVisit = upcoming.find(isVisit);
  const nextDelivery = upcoming.find((a) => !isVisit(a));
  // Recent afgerond monteursbezoek zonder reactie: vraag op het startscherm hoe het ging.
  const askFeedback = appts.data
    ?.filter((a) => isVisit(a) && a.status === 'afgerond' && !a.feedback && a.date && daysFromToday(a.date) >= -90)
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))[0];
  // Na versturen het bedankje blijven tonen tot de patiënt het scherm verlaat.
  const [thankedId, setThankedId] = useState<string | null>(null);
  const feedbackVisit = askFeedback ?? appts.data?.find((a) => a.id === thankedId);

  return (
    <div className="stack">
      <div className="page-header home-header">
        <h1 tabIndex={-1}>
          {greeting()}
          {patient.data ? `, ${patient.data.firstName}` : ''}
        </h1>
        <p className="intro">Wat kunnen wij vandaag voor u doen?</p>
      </div>

      <Link to="/assistent" className="assistant-banner">
        <span className="assistant-banner-icon" aria-hidden="true">
          <Icon name="mic" size={30} />
        </span>
        <span className="assistant-banner-text">
          <span className="assistant-banner-title">Vraag het Westfalen</span>
          <span className="assistant-banner-hint">Stel uw vraag in gewone taal, typen of praten</span>
        </span>
        <Icon name="arrow-right" size={24} />
      </Link>

      <nav aria-label="Snel naar" className="tile-grid">
        <Link to="/tellerstand" className="tile tile-main">
          <span className="tile-icon" aria-hidden="true">
            <Icon name="meter" size={30} />
          </span>
          <span className="tile-label">Tellerstand doorgeven</span>
          <span className="tile-hint">Voor uw stroomkosten</span>
        </Link>
        <Link to={nextVisit ? `/afspraken/${nextVisit.id}` : '/afspraken'} className="tile tile-main">
          <span className="tile-icon" aria-hidden="true">
            <Icon name="tool" size={30} />
          </span>
          <span className="tile-label">Mijn monteursbezoek</span>
          <span className="tile-hint">
            {nextVisit?.date ? formatDayMonth(nextVisit.date) : 'Wanneer komt de monteur?'}
          </span>
        </Link>
        <Link to="/accessoires" className="tile">
          <span className="tile-icon" aria-hidden="true">
            <Icon name="box" size={30} />
          </span>
          <span className="tile-label">Accessoires bestellen</span>
          <span className="tile-hint">Neusbril, slang en meer</span>
        </Link>
        <Link to="/contact" className="tile">
          <span className="tile-icon" aria-hidden="true">
            <Icon name="phone" size={30} />
          </span>
          <span className="tile-label">Contact</span>
          <span className="tile-hint">Bellen of een vraag stellen</span>
        </Link>
      </nav>

      <section aria-labelledby="visit-heading" className="stack-sm">
        <h2 id="visit-heading">Eerstvolgend monteursbezoek</h2>
        {appts.loading && <Loading />}
        {appts.error && <ErrorState message={appts.error} onRetry={appts.reload} />}
        {appts.data &&
          !appts.error &&
          (nextVisit ? (
            <VisitCard visit={nextVisit} highlight />
          ) : (
            <EmptyState icon="tool" title="Er is nog geen monteursbezoek gepland">
              <p>Zodra wij een bezoek inplannen, ziet u dat hier.</p>
            </EmptyState>
          ))}
      </section>

      {feedbackVisit && (
        <VisitFeedback
          key={feedbackVisit.id}
          visit={feedbackVisit}
          onDone={() => setThankedId(feedbackVisit.id)}
          subtitle={`De monteur kwam op ${formatDayMonth(feedbackVisit.date!).toLowerCase()} voor uw ${appointmentTypeLabel[feedbackVisit.type].toLowerCase()}.`}
        />
      )}

      {appts.data && !appts.error && (
        <section aria-labelledby="delivery-heading" className="stack-sm">
          <h2 id="delivery-heading">Eerstvolgende zuurstoflevering</h2>
          {nextDelivery ? (
            <AppointmentCard appointment={nextDelivery} />
          ) : (
            <EmptyState icon="truck" title="Er staan geen leveringen gepland" />
          )}
          <Link to="/afspraken" className="text-link">
            Alle afspraken bekijken
            <Icon name="arrow-right" size={20} />
          </Link>
        </section>
      )}

      <section className="card help-card" aria-labelledby="help-heading">
        <h2 id="help-heading" className="h3">
          Hulp nodig?
        </h2>
        <p>Komt u er niet uit? Bel ons gerust. Wij helpen u graag.</p>
        <CallButton block />
      </section>
    </div>
  );
}
