import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppointmentCard, isUpcoming, isVisit, VisitCard } from '../components/AppointmentCard';
import { Icon } from '../components/Icon';
import { VisitFeedback } from '../components/VisitFeedback';
import { appointmentTypeLabel, daysFromToday, formatDate } from '../data/format';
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

      <nav aria-label="Snel naar" className="primary-actions">
        <Link to="/tellerstand" className="primary-action">
          <Icon name="meter" size={34} />
          <span>Tellerstand doorgeven</span>
          <Icon name="arrow-right" className="primary-action-arrow" />
        </Link>
        <Link to={nextVisit ? `/afspraken/${nextVisit.id}` : '/afspraken'} className="primary-action">
          <Icon name="tool" size={34} />
          <span>Mijn monteursbezoek</span>
          <Icon name="arrow-right" className="primary-action-arrow" />
        </Link>
        <div className="secondary-actions">
          <Link to="/accessoires" className="secondary-action">
            <span className="secondary-icon">
              <Icon name="box" size={32} />
            </span>
            <span>Accessoires bestellen</span>
          </Link>
          <Link to="/contact" className="secondary-action">
            <span className="secondary-icon">
              <Icon name="phone" size={32} />
            </span>
            <span>Contact</span>
          </Link>
        </div>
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
        <div className="stack-sm">
          <p className="subtle feedback-context">
            De monteur kwam op {formatDate(feedbackVisit.date!)} voor uw {appointmentTypeLabel[feedbackVisit.type].toLowerCase()}.
          </p>
          <VisitFeedback key={feedbackVisit.id} visit={feedbackVisit} onDone={() => setThankedId(feedbackVisit.id)} />
        </div>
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
