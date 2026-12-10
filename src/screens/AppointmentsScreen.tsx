import { AppointmentCard, isUpcoming, isVisit, VisitCard } from '../components/AppointmentCard';
import { CallButton, EmptyState, ErrorState, Loading, PageHeader } from '../components/ui';
import { useAsync } from '../data/DataContext';

export function AppointmentsScreen() {
  const { data, error, loading, reload } = useAsync((s) => s.appointments.listAppointments());

  const visits = data?.filter(isVisit) ?? [];
  const deliveries = data?.filter((a) => !isVisit(a)) ?? [];
  const plannedVisits = visits.filter((v) => isUpcoming(v));
  const otherVisits = [...visits.filter((v) => !isUpcoming(v))].sort((a, b) =>
    a.status === 'geannuleerd' ? -1 : b.status === 'geannuleerd' ? 1 : 0,
  );
  const plannedDeliveries = deliveries.filter(isUpcoming);
  const pastDeliveries = deliveries.filter((a) => !isUpcoming(a)).reverse();

  return (
    <div className="stack">
      <PageHeader
        title="Afspraken"
        intro="Hier ziet u wanneer onze monteur bij u langskomt en wanneer wij zuurstof leveren."
      />
      {loading && <Loading />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && !error && (
        <>
          <section aria-labelledby="visits-heading" className="stack-sm">
            <h2 id="visits-heading">Monteursbezoeken</h2>
            {plannedVisits.length === 0 ? (
              <EmptyState icon="tool" title="Er is nog geen monteursbezoek gepland">
                <p>Zodra wij een bezoek inplannen, ziet u dat hier.</p>
              </EmptyState>
            ) : (
              plannedVisits.map((v) => <VisitCard key={v.id} visit={v} />)
            )}
            {otherVisits.length > 0 && (
              <>
                <h3 className="sub-heading">Geannuleerd en uitgevoerd</h3>
                {otherVisits.map((v) => (
                  <VisitCard key={v.id} visit={v} />
                ))}
              </>
            )}
          </section>

          <section aria-labelledby="deliveries-heading" className="stack-sm">
            <h2 id="deliveries-heading">Zuurstofleveringen</h2>
            {plannedDeliveries.length === 0 ? (
              <EmptyState icon="truck" title="Er staan geen leveringen gepland">
                <p>Heeft u zuurstof nodig? Neem dan contact met ons op.</p>
              </EmptyState>
            ) : (
              plannedDeliveries.map((a) => <AppointmentCard key={a.id} appointment={a} />)
            )}
            {pastDeliveries.length > 0 && (
              <>
                <h3 className="sub-heading">Afgerond</h3>
                {pastDeliveries.map((a) => (
                  <AppointmentCard key={a.id} appointment={a} />
                ))}
              </>
            )}
          </section>

          <section className="card call-card" aria-labelledby="appt-call-heading">
            <h2 id="appt-call-heading" className="h3">
              Vragen over een afspraak?
            </h2>
            <p>Komt een afspraak u niet goed uit, of heeft u een vraag? Bel ons.</p>
            <CallButton block />
          </section>
        </>
      )}
    </div>
  );
}
