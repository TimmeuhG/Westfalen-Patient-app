import { AppointmentCard } from '../components/AppointmentCard';
import { EmptyState, ErrorState, Loading, PageHeader } from '../components/ui';
import { useAsync } from '../data/DataContext';

export function AppointmentsScreen() {
  const { data, error, loading, reload } = useAsync((s) => s.appointments.listAppointments());

  const planned = data?.filter((a) => a.status === 'gepland' || a.status === 'onderweg') ?? [];
  const past = (data?.filter((a) => a.status === 'afgerond' || a.status === 'geannuleerd') ?? []).reverse();

  return (
    <div className="stack">
      <PageHeader
        title="Afspraken"
        intro="Hier ziet u wanneer wij zuurstof leveren en wanneer een servicemedewerker bij u langskomt."
      />
      {loading && <Loading />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && !error && (
        <>
          <section aria-labelledby="planned-heading" className="stack-sm">
            <h2 id="planned-heading">Gepland</h2>
            {planned.length === 0 ? (
              <EmptyState icon="calendar" title="Er staan geen afspraken gepland">
                <p>Heeft u zuurstof nodig of verwacht u een bezoek? Neem dan contact met ons op.</p>
              </EmptyState>
            ) : (
              planned.map((a) => <AppointmentCard key={a.id} appointment={a} />)
            )}
          </section>
          <section aria-labelledby="past-heading" className="stack-sm">
            <h2 id="past-heading">Afgerond</h2>
            {past.length === 0 ? (
              <EmptyState icon="check" title="Nog geen afgeronde afspraken" />
            ) : (
              past.map((a) => <AppointmentCard key={a.id} appointment={a} />)
            )}
          </section>
        </>
      )}
    </div>
  );
}
