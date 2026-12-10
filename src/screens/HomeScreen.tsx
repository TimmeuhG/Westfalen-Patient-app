import { Link } from 'react-router-dom';
import { AppointmentCard } from '../components/AppointmentCard';
import { Icon } from '../components/Icon';
import { ActionTile, EmptyState, ErrorState, Loading } from '../components/ui';
import { useAsync } from '../data/DataContext';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Goedemorgen';
  if (h < 18) return 'Goedemiddag';
  return 'Goedenavond';
}

export function HomeScreen() {
  const patient = useAsync((s) => s.patient.getPatient());
  const appts = useAsync((s) => s.appointments.listAppointments());

  const upcoming = appts.data?.filter((a) => a.status === 'gepland' || a.status === 'onderweg') ?? [];
  const next = upcoming[0];

  return (
    <div className="stack">
      <div className="page-header">
        <h1 tabIndex={-1}>
          {greeting()}
          {patient.data ? `, ${patient.data.firstName}` : ''}
        </h1>
      </div>

      <section aria-labelledby="next-heading" className="stack-sm">
        <h2 id="next-heading">Uw eerstvolgende afspraak</h2>
        {appts.loading && <Loading />}
        {appts.error && <ErrorState message={appts.error} onRetry={appts.reload} />}
        {!appts.loading &&
          !appts.error &&
          (next ? (
            <>
              <AppointmentCard appointment={next} highlight />
              {upcoming.length > 1 && (
                <Link to="/afspraken" className="text-link">
                  Bekijk alle afspraken ({upcoming.length})
                  <Icon name="chevron-right" size={20} />
                </Link>
              )}
            </>
          ) : (
            <EmptyState icon="calendar" title="Er staan geen leveringen of bezoeken gepland">
              <p>Zodra er een afspraak is ingepland, ziet u die hier.</p>
            </EmptyState>
          ))}
      </section>

      <section aria-labelledby="actions-heading" className="stack-sm">
        <h2 id="actions-heading">Wat wilt u doen?</h2>
        <div className="action-grid">
          <ActionTile
            to="/tellerstand"
            icon="meter"
            label="Tellerstand doorgeven"
            hint="Het aantal uren van uw apparaat"
          />
          <ActionTile
            to="/accessoires"
            icon="box"
            label="Accessoires bestellen"
            hint="Bijvoorbeeld een neusbril of slang"
          />
          <ActionTile to="/contact" icon="phone" label="Contact" hint="Bellen of een vraag stellen" />
        </div>
      </section>
    </div>
  );
}
