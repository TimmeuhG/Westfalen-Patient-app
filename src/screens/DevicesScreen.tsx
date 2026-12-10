import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { EmptyState, ErrorState, Loading, PageHeader, ProductImage } from '../components/ui';
import { useAsync } from '../data/DataContext';
import { formatDate, formatHours, formatShortDate } from '../data/format';
import type { Device } from '../data/types';

function DeviceCard({ device }: { device: Device }) {
  const readings = useAsync((s) => s.devices.listMeterReadings(device.id), [device.id]);
  const last = readings.data?.[0];
  return (
    <article className="card" aria-labelledby={`dev-${device.id}`}>
      <div className="device-hero">
        <ProductImage image={device.image} size="lg" />
        <div className="device-hero-text">
          <h2 id={`dev-${device.id}`} className="h3">
            {device.name}
          </h2>
          <p className="device-model">{device.model}</p>
          {device.summary && <p className="subtle">{device.summary}</p>}
        </div>
      </div>
      <dl className="facts">
        <div>
          <dt>Serienummer</dt>
          <dd className="mono">{device.serialNumber}</dd>
        </div>
        <div>
          <dt>Volgend onderhoud</dt>
          <dd>{device.nextMaintenanceDate ? formatDate(device.nextMaintenanceDate) : 'Nog niet bekend'}</dd>
        </div>
        <div>
          <dt>Laatste tellerstand</dt>
          <dd>
            {readings.loading
              ? 'Laden…'
              : readings.error
                ? 'Kan nu niet worden getoond'
                : last
                  ? `${formatHours(last.hours)} (afgelezen op ${formatShortDate(last.readingDate)})`
                  : 'Nog geen tellerstand doorgegeven'}
          </dd>
        </div>
      </dl>
      {device.tips && device.tips.length > 0 && (
        <details className="disclosure device-tips">
          <summary>
            <Icon name="book" size={26} />
            Uitleg bij dit apparaat
          </summary>
          <ul className="tips-list">
            {device.tips.map((t) => (
              <li key={t.title}>
                <h3 className="tip-title">{t.title}</h3>
                <p>{t.text}</p>
              </li>
            ))}
          </ul>
          <p className="subtle">Lees ook de gebruiksaanwijzing van uw apparaat. Twijfelt u? Bel ons.</p>
        </details>
      )}
      <div className="button-row">
        <Link to={`/apparatuur/${device.id}/tellerstand`} className="btn btn-primary">
          <Icon name="meter" />
          Tellerstand doorgeven
        </Link>
        <Link to={`/accessoires?apparaat=${device.id}`} className="btn btn-secondary">
          <Icon name="box" />
          Accessoires bestellen
        </Link>
      </div>
    </article>
  );
}

export function DevicesScreen() {
  const { data, error, loading, reload } = useAsync((s) => s.devices.listDevices());
  return (
    <div className="stack">
      <PageHeader title="Mijn apparatuur" intro="Deze apparaten heeft u van Westfalen Medical in gebruik." />
      {loading && <Loading />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && !error && data.length === 0 && (
        <EmptyState icon="device" title="Er zijn geen apparaten aan u gekoppeld">
          <p>Klopt dit niet? Neem dan contact met ons op.</p>
          <Link to="/contact" className="btn btn-secondary">
            <Icon name="phone" />
            Contact opnemen
          </Link>
        </EmptyState>
      )}
      {data && !error && data.map((d) => <DeviceCard key={d.id} device={d} />)}
    </div>
  );
}
