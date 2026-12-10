import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { describedBy, EmptyState, ErrorState, Field, FormError, Loading, PageHeader, Success } from '../components/ui';
import { errorMessage, useAsync, useData } from '../data/DataContext';
import { formatDateTime, formatHours } from '../data/format';
import type { Device, MeterReading } from '../data/types';
import { parseMeterInput } from '../data/validation';

export function MeterReadingScreen() {
  const { deviceId } = useParams();
  const devices = useAsync((s) => s.devices.listDevices());

  if (devices.loading) return <Loading />;
  if (devices.error)
    return (
      <div className="stack">
        <PageHeader title="Tellerstand doorgeven" back="/" />
        <ErrorState message={devices.error} onRetry={devices.reload} />
      </div>
    );

  const list = devices.data ?? [];
  const device = deviceId ? list.find((d) => d.id === deviceId) : list.length === 1 ? list[0] : undefined;

  if (list.length === 0)
    return (
      <div className="stack">
        <PageHeader title="Tellerstand doorgeven" back="/" />
        <EmptyState icon="device" title="Er zijn geen apparaten aan u gekoppeld">
          <p>U kunt daarom nu geen tellerstand doorgeven.</p>
        </EmptyState>
      </div>
    );

  if (!device) return <DeviceChooser devices={list} />;
  return <MeterForm key={device.id} device={device} back={deviceId ? '/apparatuur' : '/'} />;
}

function DeviceChooser({ devices }: { devices: Device[] }) {
  return (
    <div className="stack">
      <PageHeader title="Tellerstand doorgeven" back="/" intro="Voor welk apparaat wilt u de tellerstand doorgeven?" />
      <ul className="choice-list">
        {devices.map((d) => (
          <li key={d.id}>
            <Link to={`/apparatuur/${d.id}/tellerstand`} className="action-tile">
              <span className="action-icon">
                <Icon name="device" size={30} />
              </span>
              <span className="action-text">
                <span className="action-label">{d.name}</span>
                <span className="action-hint">Serienummer {d.serialNumber}</span>
              </span>
              <Icon name="chevron-right" className="action-chevron" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Step = 'form' | 'confirm-lower' | 'done';

function MeterForm({ device, back }: { device: Device; back: string }) {
  const { service, refresh } = useData();
  const navigate = useNavigate();
  const readings = useAsync((s) => s.devices.listMeterReadings(device.id), [device.id]);
  const [value, setValue] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>('form');
  const [pendingHours, setPendingHours] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [receipt, setReceipt] = useState<MeterReading | null>(null);

  const previous = readings.data?.[0];

  async function send(hours: number, confirmedLower: boolean) {
    setSending(true);
    setSubmitError(null);
    try {
      const r = await service.devices.submitMeterReading({ deviceId: device.id, hours, confirmedLower });
      setReceipt(r);
      setStep('done');
      setValue('');
      refresh();
    } catch (e) {
      setSubmitError(errorMessage(e));
      setStep('form');
    } finally {
      setSending(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const { hours, error } = parseMeterInput(value);
    setFieldError(error);
    if (hours === null) return;
    if (previous && hours < previous.hours) {
      setPendingHours(hours);
      setStep('confirm-lower');
      return;
    }
    void send(hours, false);
  }

  return (
    <div className="stack">
      <PageHeader title="Tellerstand doorgeven" back={back} />

      <div className="card card-flat">
        <p className="device-line">
          <Icon name="device" size={24} />
          <strong>{device.name}</strong>
        </p>
        <p className="subtle">Serienummer {device.serialNumber}</p>
        <p>
          Vorige stand:{' '}
          <strong>
            {readings.loading ? 'laden…' : previous ? formatHours(previous.hours) : 'nog geen stand doorgegeven'}
          </strong>
        </p>
      </div>

      {step === 'done' && receipt && (
        <Success title="Bedankt, wij hebben uw tellerstand ontvangen">
          <p>
            Tellerstand: <strong>{formatHours(receipt.hours)}</strong>
            <br />
            Ontvangen op {formatDateTime(receipt.submittedAt)}
            <br />
            Ontvangstnummer: <strong className="mono">{receipt.reference}</strong>
          </p>
          <div className="button-row">
            <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
              <Icon name="home" />
              Naar het startscherm
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setStep('form')}>
              Nog een stand doorgeven
            </button>
          </div>
        </Success>
      )}

      {step === 'confirm-lower' && pendingHours !== null && previous && (
        <div
          className="notice notice-warning"
          role="alertdialog"
          aria-labelledby="lower-title"
          aria-describedby="lower-desc"
        >
          <Icon name="alert" size={32} />
          <div>
            <p className="notice-title" id="lower-title">
              Controleer de tellerstand
            </p>
            <p id="lower-desc">
              U vulde <strong>{formatHours(pendingHours)}</strong> in. Dat is lager dan de vorige stand van{' '}
              <strong>{formatHours(previous.hours)}</strong>. Meestal is de nieuwe stand hoger. Kijk nog eens goed op
              het display van uw apparaat.
            </p>
            <div className="button-row">
              <button type="button" className="btn btn-primary" onClick={() => setStep('form')} autoFocus>
                <Icon name="edit" />
                Stand aanpassen
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={sending}
                onClick={() => send(pendingHours, true)}
              >
                <Icon name="check" />
                {sending ? 'Bezig met versturen…' : 'De stand klopt, toch versturen'}
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 'form' && (
        <form className="card stack-sm" onSubmit={onSubmit} noValidate>
          <FormError message={submitError} />
          <Field
            id="hours"
            label="Nieuwe tellerstand (in uren)"
            hint="U vindt de tellerstand op het display of urenteller van het apparaat. Vul alleen hele uren in."
            error={fieldError}
          >
            <div className="input-suffix">
              <input
                id="hours"
                name="hours"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  if (fieldError) setFieldError(null);
                }}
                aria-invalid={!!fieldError}
                aria-describedby={describedBy('hours', true, fieldError)}
              />
              <span aria-hidden="true">uur</span>
            </div>
          </Field>
          <button type="submit" className="btn btn-primary btn-block" disabled={sending}>
            {sending ? 'Bezig met versturen…' : 'Tellerstand versturen'}
          </button>
        </form>
      )}

      <section aria-labelledby="history-heading" className="stack-sm">
        <h2 id="history-heading">Eerder doorgegeven standen</h2>
        {readings.loading && <Loading />}
        {readings.error && <ErrorState message={readings.error} onRetry={readings.reload} />}
        {readings.data && readings.data.length === 0 && (
          <EmptyState icon="meter" title="U heeft voor dit apparaat nog geen tellerstand doorgegeven" />
        )}
        {readings.data && readings.data.length > 0 && (
          <ul className="history-list">
            {readings.data.map((r) => (
              <li key={r.id}>
                <span className="history-main">{formatHours(r.hours)}</span>
                <span className="history-sub">
                  {formatDateTime(r.submittedAt)} · nr. {r.reference}
                  {r.confirmedLower && ' · lager dan vorige stand, door u bevestigd'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
