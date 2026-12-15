import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { adviseAccessories, type AccessoryAdvice } from '../assistant/accessoryAdvice';
import { Icon } from '../components/Icon';
import { MicButton } from '../components/MicButton';
import { UrgencyNotice } from '../components/UrgencyNotice';
import { Steps } from '../components/Steps';
import {
  Badge,
  EmptyState,
  ErrorState,
  FormError,
  InfoNote,
  Loading,
  PageHeader,
  ProductImage,
  Success,
  type BadgeTone,
} from '../components/ui';
import { errorMessage, useAsync, useData } from '../data/DataContext';
import { accessoryStatusLabel, formatAddress, formatDateTime } from '../data/format';
import type { Accessory, AccessoryRequest, AccessoryRequestStatus, Device } from '../data/types';

const statusTone: Record<AccessoryRequestStatus, BadgeTone> = {
  aanvraag_ontvangen: 'info',
  in_behandeling: 'warning',
  verzonden: 'info',
  geleverd: 'success',
  afgewezen: 'danger',
};

export function AccessoriesScreen() {
  const devices = useAsync((s) => s.devices.listDevices());
  const [params, setParams] = useSearchParams();

  const list = devices.data ?? [];
  const selectedId = params.get('apparaat') ?? list[0]?.id;
  const device = list.find((d) => d.id === selectedId) ?? list[0];
  const preselect = params.get('kies');

  return (
    <div className="stack">
      <PageHeader
        title="Accessoires bestellen"
        back="/"
        intro="Kies het apparaat en de accessoires die u nodig heeft. Wij controleren uw aanvraag en laten weten wanneer deze wordt verzonden."
      />
      {devices.loading && <Loading />}
      {devices.error && <ErrorState message={devices.error} onRetry={devices.reload} />}
      {devices.data && list.length === 0 && (
        <EmptyState icon="device" title="Er zijn geen apparaten aan u gekoppeld">
          <p>Daarom kunt u nu geen accessoires bestellen.</p>
        </EmptyState>
      )}
      {list.length > 0 && (
        <AdviceCard
          devices={list}
          initial={params.get('advies') ?? ''}
          onChoose={(deviceId, accessoryId) => setParams({ apparaat: deviceId, kies: accessoryId }, { replace: true })}
        />
      )}
      {device && (
        <>
          {list.length > 1 && (
            <fieldset className="segmented">
              <legend>Voor welk apparaat?</legend>
              {list.map((d) => (
                <label key={d.id} className={d.id === device.id ? 'selected' : undefined}>
                  <input
                    type="radio"
                    name="device"
                    value={d.id}
                    checked={d.id === device.id}
                    onChange={() => setParams({ apparaat: d.id }, { replace: true })}
                  />
                  <ProductImage image={d.image} size="sm" />
                  <span>
                    {d.name}
                    <span className="subtle option-sub">{d.model}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          <OrderFlow key={`${device.id}-${preselect ?? ''}`} device={device} preselect={preselect} />
        </>
      )}
      {devices.data && <RequestOverview devices={list} />}
    </div>
  );
}

type Step = 'choose' | 'review' | 'done';

function OrderFlow({ device, preselect }: { device: Device; preselect: string | null }) {
  const { service, refresh } = useData();
  const accessories = useAsync((s) => s.orders.listAccessories(device.id), [device.id]);
  const patient = useAsync((s) => s.patient.getPatient());
  const changes = useAsync((s) => s.patient.listChangeRequests());
  const [qty, setQty] = useState<Record<string, number>>(() => (preselect ? { [preselect]: 1 } : {}));
  const listRef = useRef<HTMLElement>(null);

  // Gekozen vanuit het advies: scroll naar het product, zodat de patiënt ziet dat het al is aangevinkt.
  useEffect(() => {
    if (!preselect || !accessories.data) return;
    listRef.current?.querySelector(`#acc-${preselect}`)?.closest('li')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [preselect, accessories.data]);
  const [step, setStep] = useState<Step>('choose');
  const [addressOk, setAddressOk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<AccessoryRequest | null>(null);

  const chosen = (accessories.data ?? []).filter((a) => (qty[a.id] ?? 0) > 0);
  const pendingAddress = changes.data?.find((c) => c.field === 'address' && c.status === 'in_behandeling');

  function setQuantity(id: string, n: number, max: number) {
    setQty((q) => ({ ...q, [id]: Math.max(0, Math.min(max, n)) }));
    setError(null);
  }

  async function confirm() {
    if (!addressOk) {
      setError('Bevestig eerst dat het afleveradres klopt.');
      return;
    }
    setSending(true);
    setError(null);
    try {
      const r = await service.orders.submitAccessoryRequest({
        deviceId: device.id,
        items: chosen.map((a) => ({ accessoryId: a.id, quantity: qty[a.id] })),
      });
      setResult(r);
      setStep('done');
      setQty({});
      setAddressOk(false);
      refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSending(false);
    }
  }

  if (step === 'done' && result)
    return (
      <>
        <Steps current={3} labels={['Kiezen', 'Controleren', 'Aangevraagd']} />
        <Success title="Uw aanvraag is ontvangen">
          <p>
            Aanvraagnummer: <strong className="mono">{result.requestNumber}</strong>
            <br />
            Status: <strong>{accessoryStatusLabel[result.status]}</strong>
          </p>
          <p>
            Wij controleren uw aanvraag. De verzending is nog niet bevestigd. U ziet de status van uw aanvraag hieronder
            bij ‘Mijn aanvragen’.
          </p>
          <div className="button-row">
            <Link to="/" className="btn btn-primary">
              <Icon name="home" />
              Naar het startscherm
            </Link>
            <button type="button" className="btn btn-secondary" onClick={() => setStep('choose')}>
              Nog iets bestellen
            </button>
          </div>
        </Success>
      </>
    );

  if (accessories.loading) return <Loading />;
  if (accessories.error) return <ErrorState message={accessories.error} onRetry={accessories.reload} />;

  if (step === 'review')
    return (
      <>
        <Steps current={2} labels={['Kiezen', 'Controleren', 'Aangevraagd']} />
        <section className="card stack-sm" aria-labelledby="review-heading">
          <h2 id="review-heading">Controleer uw aanvraag</h2>
          <p className="subtle">Voor: {device.name}</p>
          <ul className="history-list">
            {chosen.map((a) => (
              <li key={a.id}>
                <span className="history-main">
                  {qty[a.id]} × {a.name}
                </span>
              </li>
            ))}
          </ul>
          <h3>Afleveradres</h3>
          {patient.loading && <Loading />}
          {patient.error && <ErrorState message={patient.error} onRetry={patient.reload} />}
          {patient.data && (
            <>
              <p className="address-block">
                {patient.data.firstName} {patient.data.lastName}
                <br />
                {patient.data.address.street}
                <br />
                {patient.data.address.postalCode} {patient.data.address.city}
              </p>
              {pendingAddress && (
                <InfoNote>
                  <p>
                    Uw adreswijziging naar <strong>{pendingAddress.newValue}</strong> wordt nog verwerkt. Tot die tijd
                    leveren wij op het adres hierboven.
                  </p>
                </InfoNote>
              )}
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={addressOk}
                  onChange={(e) => {
                    setAddressOk(e.target.checked);
                    setError(null);
                  }}
                />
                <span>Dit afleveradres klopt</span>
              </label>
              <p className="subtle">
                Klopt het adres niet? <Link to="/profiel">Geef een adreswijziging door</Link> of bel ons.
              </p>
            </>
          )}
          <FormError message={error} />
          <div className="button-row">
            <button type="button" className="btn btn-primary" onClick={confirm} disabled={sending || !patient.data}>
              <Icon name="check" />
              {sending ? 'Bezig met versturen…' : 'Aanvraag bevestigen'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setStep('choose')}>
              <Icon name="edit" />
              Aanpassen
            </button>
          </div>
        </section>
      </>
    );

  const items = accessories.data ?? [];
  return (
    <>
      <Steps current={1} labels={['Kiezen', 'Controleren', 'Aangevraagd']} />
      <section className="stack-sm" aria-labelledby="acc-heading" ref={listRef}>
        <h2 id="acc-heading">Passend bij: {device.name}</h2>
        <p className="subtle">
          Deze producten vallen onder de vergoede zorg, als u voldoet aan de richtlijnen van uw zorgverzekeraar. Extra
          accu's en comfortartikelen, zoals neusgel, koopt u in de webshop van Westfalen Medical.
        </p>
        {items.length === 0 ? (
          <EmptyState icon="box" title="Voor dit apparaat zijn geen accessoires te bestellen" />
        ) : (
          <ul className="accessory-list">
            {items.map((a) => {
              const n = qty[a.id] ?? 0;
              return (
                <li key={a.id} className={`card accessory${n > 0 ? ' card-highlight' : ''}`}>
                  <ProductImage image={a.image} size="md" />
                  <div className="accessory-text">
                    <h3 id={`acc-${a.id}`}>{a.name}</h3>
                    <p>{a.description}</p>
                    <p className="subtle">Maximaal {a.maxQuantity} per aanvraag</p>
                  </div>
                  <div className="stepper" role="group" aria-labelledby={`acc-${a.id}`}>
                    <button
                      type="button"
                      className="btn btn-icon"
                      aria-label={`Eén ${a.name} minder`}
                      disabled={n === 0}
                      onClick={() => setQuantity(a.id, n - 1, a.maxQuantity)}
                    >
                      <Icon name="minus" />
                    </button>
                    <output aria-live="polite" aria-label={`Aantal ${a.name}`}>
                      {n}
                    </output>
                    <button
                      type="button"
                      className="btn btn-icon"
                      aria-label={`Eén ${a.name} meer`}
                      disabled={n >= a.maxQuantity}
                      onClick={() => setQuantity(a.id, n + 1, a.maxQuantity)}
                    >
                      <Icon name="plus" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <FormError message={error} />
        {items.length > 0 && (
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => {
              if (chosen.length === 0) {
                setError('Kies eerst minimaal één accessoire met de plus-knop.');
                return;
              }
              setStep('review');
            }}
          >
            Verder naar controleren
            <Icon name="chevron-right" />
          </button>
        )}
      </section>
    </>
  );
}

function RequestOverview({ devices }: { devices: Device[] }) {
  const { data, error, loading, reload } = useAsync((s) => s.orders.listAccessoryRequests());
  const deviceName = (id: string) => devices.find((d) => d.id === id)?.name ?? 'Apparaat';
  return (
    <section aria-labelledby="requests-heading" className="stack-sm">
      <h2 id="requests-heading">Mijn aanvragen</h2>
      {loading && <Loading />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && data.length === 0 && <EmptyState icon="list" title="U heeft nog geen accessoires aangevraagd" />}
      {data &&
        data.map((r) => (
          <article key={r.id} className="card" aria-label={`Aanvraag ${r.requestNumber}`}>
            <div className="card-top">
              <h3 className="mono">{r.requestNumber}</h3>
              <Badge tone={statusTone[r.status]}>{accessoryStatusLabel[r.status]}</Badge>
            </div>
            <ul className="plain-list">
              {r.items.map((i) => (
                <li key={i.accessoryId}>
                  {i.quantity} × {i.name}
                </li>
              ))}
            </ul>
            <p className="subtle">
              Voor {deviceName(r.deviceId)} · aangevraagd op {formatDateTime(r.createdAt)}
              <br />
              Afleveradres: {formatAddress(r.deliveryAddress)}
            </p>
          </article>
        ))}
    </section>
  );
}

/**
 * Accessoire-advies: de patiënt beschrijft in eigen woorden wat er speelt
 * en krijgt de producten die bij de eigen apparatuur passen.
 */
function AdviceCard({
  devices,
  initial,
  onChoose,
}: {
  devices: Device[];
  initial: string;
  onChoose: (deviceId: string, accessoryId: string) => void;
}) {
  const { service } = useData();
  const [text, setText] = useState(initial);
  const [advice, setAdvice] = useState<AccessoryAdvice | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(!!initial);

  async function run(complaint: string) {
    if (complaint.trim().length < 3) {
      setError('Beschrijf in een paar woorden wat er is, bijvoorbeeld: mijn neus is droog.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const byDevice: Record<string, Accessory[]> = {};
      for (const d of devices) byDevice[d.id] = await service.orders.listAccessories(d.id);
      await new Promise((r) => setTimeout(r, 500));
      setAdvice(adviseAccessories(complaint, devices, byDevice));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  // Vanuit de assistent: advies direct tonen.
  useEffect(() => {
    if (initial) void run(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void run(text);
  }

  if (!open)
    return (
      <button type="button" className="assistant-banner assistant-banner-small" onClick={() => setOpen(true)}>
        <span className="assistant-banner-icon" aria-hidden="true">
          <Icon name="sparkle" size={26} />
        </span>
        <span className="assistant-banner-text">
          <span className="assistant-banner-title">Weet u niet wat u nodig heeft?</span>
          <span className="assistant-banner-hint">Vertel wat er is, wij geven advies</span>
        </span>
        <Icon name="arrow-right" size={24} />
      </button>
    );

  return (
    <section className="card stack-sm advice-card" aria-labelledby="advice-heading">
      <h2 id="advice-heading" className="h3">
        <Icon name="sparkle" size={24} /> Advies op maat
      </h2>
      <form className="stack-sm" onSubmit={onSubmit} noValidate aria-label="Accessoire-advies">
        <div className="field">
          <label htmlFor="adviceInput">Wat merkt u, of wat wilt u kunnen?</label>
          <p className="field-hint" id="adviceInput-hint">
            Bijvoorbeeld: mijn neus is droog, de slang is te kort of de neusbril knelt achter mijn oren.
          </p>
          <input
            id="adviceInput"
            type="text"
            value={text}
            aria-describedby="adviceInput-hint"
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
          />
        </div>
        <FormError message={error} />
        <div className="button-row">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            <Icon name="sparkle" />
            {busy ? 'Even kijken…' : 'Geef advies'}
          </button>
          <MicButton
            onText={(t, final) => {
              setText(t);
              if (final) void run(t);
            }}
          />
        </div>
      </form>

      {advice && !busy && <AdviceResult advice={advice} onChoose={onChoose} />}
    </section>
  );
}

function AdviceResult({ advice, onChoose }: { advice: AccessoryAdvice; onChoose: (deviceId: string, accessoryId: string) => void }) {
  if (advice.triage.urgency !== 'normaal')
    return <UrgencyNotice urgency={advice.triage.urgency} reason={advice.triage.reason} />;
  if (advice.suggestions.length === 0 && advice.webshop.length === 0)
    return (
      <div className="stack-sm" role="status">
        <p>
          Ik weet niet zeker welk product u helpt. Kijk hieronder bij de accessoires van uw apparaat, of{' '}
          <Link to="/contact">stel uw vraag aan een medewerker</Link>.
        </p>
      </div>
    );
  return (
    <div className="stack-sm" role="status" aria-label="Advies">
      <p>
        Ik begrijp dat <strong>{advice.understood[0]}</strong>. Dit past bij uw apparatuur:
      </p>
      <ul className="advice-list">
        {advice.suggestions.map((s) => (
          <li key={s.accessory.id} className="advice-item">
            <ProductImage image={s.accessory.image} size="sm" />
            <div className="advice-text">
              <h3 className="h4">{s.accessory.name}</h3>
              <p className="subtle">Voor uw {s.device.name.toLowerCase()}</p>
              <p>{s.why}</p>
            </div>
            <button type="button" className="btn btn-secondary btn-small" onClick={() => onChoose(s.device.id, s.accessory.id)}>
              <Icon name="plus" size={20} />
              Kies<span className="sr-only"> {s.accessory.name}</span>
            </button>
          </li>
        ))}
        {advice.webshop.map((w) => (
          <li key={w.url} className="advice-item">
            <ProductImage image={w.image} size="sm" />
            <div className="advice-text">
              <h3 className="h4">{w.name}</h3>
              <p className="subtle">In de webshop, niet vergoed</p>
              <p>{w.text}</p>
            </div>
            <a href={w.url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-small">
              Webshop<span className="sr-only"> {w.name} (opent nieuw venster)</span>
              <Icon name="arrow-right" size={20} />
            </a>
          </li>
        ))}
      </ul>
      {advice.tips.length > 0 && (
        <InfoNote>
          <p>
            <strong>Tip:</strong> {advice.tips[0]}
          </p>
        </InfoNote>
      )}
    </div>
  );
}
