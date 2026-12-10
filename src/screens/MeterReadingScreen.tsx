import { useRef, useState, type FormEvent } from 'react';
import { getMeterRecognizer, LOW_CONFIDENCE, type RecognitionResult } from '../ocr/MeterReadingRecognizer';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { PhotoPicker } from '../components/PhotoPicker';
import { Steps } from '../components/Steps';
import {
  CallButton,
  describedBy,
  EmptyState,
  ErrorState,
  Field,
  FormError,
  InfoNote,
  Loading,
  PageHeader,
  ProductImage,
  Success,
} from '../components/ui';
import { errorMessage, useAsync, useData } from '../data/DataContext';
import { formatDateTime, formatHours, formatShortDate } from '../data/format';
import type { Device, MeterReading } from '../data/types';
import { parseMeterInput, todayIso, validateReadingDate } from '../data/validation';

const INTRO = 'Geef de tellerstand van uw zuurstofapparaat door voor uw stroomkostenvergoeding.';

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
  // Eén apparaat: automatisch selecteren
  const device = deviceId ? list.find((d) => d.id === deviceId) : list.length === 1 ? list[0] : undefined;

  if (list.length === 0)
    return (
      <div className="stack">
        <PageHeader title="Tellerstand doorgeven" back="/" intro={INTRO} />
        <EmptyState icon="device" title="Er zijn geen apparaten aan u gekoppeld">
          <p>U kunt daarom nu geen tellerstand doorgeven. Klopt dit niet? Bel ons.</p>
          <CallButton variant="secondary" />
        </EmptyState>
      </div>
    );

  if (!device) return <DeviceChooser devices={list} />;
  return <MeterFlow key={device.id} device={device} multiple={list.length > 1} />;
}

function DeviceChooser({ devices }: { devices: Device[] }) {
  return (
    <div className="stack">
      <PageHeader title="Tellerstand doorgeven" back="/" intro={INTRO} />
      <section className="stack-sm" aria-labelledby="choose-heading">
        <h2 id="choose-heading">Voor welk apparaat geeft u de stand door?</h2>
        <p className="subtle">Het serienummer staat op een sticker op het apparaat.</p>
        <ul className="choice-list">
          {devices.map((d) => (
            <li key={d.id}>
              <Link to={`/apparatuur/${d.id}/tellerstand`} className="action-tile">
                <ProductImage image={d.image} size="sm" />
                <span className="action-text">
                  <span className="action-label">{d.name}</span>
                  <span className="action-hint">{d.model}</span>
                  <span className="action-hint">
                    Serienummer <span className="mono">{d.serialNumber}</span>
                  </span>
                </span>
                <Icon name="arrow-right" className="action-chevron" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <StroomkostenInfo />
    </div>
  );
}

function StroomkostenInfo() {
  return (
    <details className="card disclosure">
      <summary>Waarom geeft u de tellerstand door?</summary>
      <div className="stack-sm">
        <p>
          Heeft u thuis een vaste zuurstofconcentrator? Dan heeft u mogelijk recht op een tegemoetkoming in de
          stroomkosten. Sommige zorgverzekeraars gebruiken daarvoor uw tellerstanden.
        </p>
        <p>
          Of u een tegemoetkoming krijgt en hoe hoog die is, verschilt per zorgverzekeraar. Wat voor u geldt, staat in
          de informatiebrief die u van ons kreeg bij de start van uw therapie.
        </p>
      </div>
    </details>
  );
}

type Step = 'form' | 'check-lower' | 'summary' | 'done';

interface Draft {
  hours: number;
  readingDate: string;
  confirmedLower: boolean;
  key: string; // idempotency-sleutel, blijft gelijk bij opnieuw proberen
}

function MeterFlow({ device, multiple }: { device: Device; multiple: boolean }) {
  const { service, refresh } = useData();
  const navigate = useNavigate();
  const readings = useAsync((s) => s.devices.listMeterReadings(device.id), [device.id]);
  const today = todayIso();

  const [value, setValue] = useState('');
  const [date, setDate] = useState(today);
  const [photo, setPhoto] = useState<string | null>(null);
  const [ocr, setOcr] = useState<{ status: 'idle' | 'busy' | 'done' | 'error'; result?: RecognitionResult; accepted?: boolean; dismissed?: boolean }>({
    status: 'idle',
  });
  const ocrRun = useRef(0);

  async function onPhoto(next: string | null) {
    setPhoto(next);
    const run = ++ocrRun.current;
    if (!next) {
      setOcr({ status: 'idle' });
      return;
    }
    setOcr({ status: 'busy' });
    try {
      const result = await getMeterRecognizer().recognize(next);
      if (run === ocrRun.current) setOcr({ status: 'done', result });
    } catch {
      if (run === ocrRun.current) setOcr({ status: 'error' });
    }
  }

  function acceptOcr() {
    if (ocr.result?.value == null) return;
    setValue(String(ocr.result.value).replace('.', ','));
    setErrors((er) => ({ ...er, hours: null }));
    setOcr((o) => ({ ...o, accepted: true }));
    document.getElementById('hours')?.focus();
  }
  const [errors, setErrors] = useState<{ hours?: string | null; date?: string | null }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>('form');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false); // blokkeert direct, ook vóór React opnieuw rendert
  const [receipt, setReceipt] = useState<MeterReading | null>(null);

  const previous = readings.data?.[0];

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const { hours, error } = parseMeterInput(value);
    const dateError = validateReadingDate(date, today, previous?.readingDate);
    setErrors({ hours: error, date: dateError });
    if (hours === null || dateError) return;
    setDraft({ hours, readingDate: date, confirmedLower: false, key: crypto.randomUUID() });
    setSubmitError(null);
    setStep(previous && hours < previous.hours ? 'check-lower' : 'summary');
  }

  async function send() {
    if (!draft || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setSubmitError(null);
    try {
      const r = await service.devices.submitMeterReading({
        deviceId: device.id,
        hours: draft.hours,
        readingDate: draft.readingDate,
        confirmedLower: draft.confirmedLower,
        idempotencyKey: draft.key,
        photo,
      });
      setReceipt(r);
      setStep('done');
      setValue('');
      setDate(today);
      setPhoto(null);
      setOcr({ status: 'idle' });
      refresh();
    } catch (e) {
      setSubmitError(errorMessage(e));
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  return (
    <div className="stack">
      <PageHeader title="Tellerstand doorgeven" back={multiple ? '/tellerstand' : '/'} intro={INTRO} />
      <Steps
        current={step === 'done' ? 3 : step === 'summary' ? 2 : 1}
        labels={['Invullen', 'Controleren', 'Verstuurd']}
      />

      <section className="card card-flat device-summary" aria-label="Gekozen apparaat">
        <div className="device-line-img">
          <ProductImage image={device.image} size="sm" />
          <div>
            <p>
              <strong>{device.name}</strong>
            </p>
            <p className="subtle">{device.model}</p>
            <p className="subtle">
              Serienummer <span className="mono">{device.serialNumber}</span>
            </p>
          </div>
        </div>
        <p className="last-reading">
          {readings.loading ? (
            'Laatste stand wordt geladen…'
          ) : previous ? (
            <>
              Laatst doorgegeven: <strong>{formatHours(previous.hours)}</strong>, afgelezen op{' '}
              {formatShortDate(previous.readingDate)}
            </>
          ) : (
            'U heeft voor dit apparaat nog geen tellerstand doorgegeven.'
          )}
        </p>
        {multiple && step !== 'done' && (
          <Link to="/tellerstand" className="text-link">
            Ander apparaat kiezen
            <Icon name="arrow-right" size={20} />
          </Link>
        )}
      </section>

      {step === 'done' && receipt && (
        <Success title="Uw tellerstand is ontvangen">
          <dl className="facts facts-compact">
            <div>
              <dt>Tellerstand</dt>
              <dd>{formatHours(receipt.hours)}</dd>
            </div>
            <div>
              <dt>Afgelezen op</dt>
              <dd>{formatShortDate(receipt.readingDate)}</dd>
            </div>
            <div>
              <dt>Ontvangstnummer</dt>
              <dd className="mono">{receipt.reference}</dd>
            </div>
            {receipt.photo && (
              <div>
                <dt>Foto</dt>
                <dd>Meegestuurd</dd>
              </div>
            )}
          </dl>
          <p>U hoeft verder niets te doen. De stand staat hieronder in uw overzicht.</p>
          <div className="button-row">
            <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
              <Icon name="home" />
              Naar het startscherm
            </button>
          </div>
        </Success>
      )}

      {step === 'check-lower' && draft && previous && (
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
              U vulde <strong>{formatHours(draft.hours)}</strong> in. Dat is lager dan de vorige stand van dit apparaat
              (<strong>{formatHours(previous.hours)}</strong>). Kijk nog eens goed op het display van het apparaat.
            </p>
            <p>Twijfelt u, of is uw apparaat vervangen? Bel ons, dan kijken wij met u mee.</p>
            <div className="button-row">
              <button type="button" className="btn btn-primary" onClick={() => setStep('form')} autoFocus>
                <Icon name="edit" />
                Stand aanpassen
              </button>
              <CallButton variant="secondary" />
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setDraft({ ...draft, confirmedLower: true });
                  setStep('summary');
                }}
              >
                De stand klopt, ga verder
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 'summary' && draft && (
        <section className="card stack-sm" aria-labelledby="summary-heading">
          <h2 id="summary-heading">Controleer en verstuur</h2>
          <dl className="facts">
            <div>
              <dt>Apparaat</dt>
              <dd>
                {device.name}
                <br />
                <span className="subtle">
                  Serienummer <span className="mono">{device.serialNumber}</span>
                </span>
              </dd>
            </div>
            <div>
              <dt>Tellerstand</dt>
              <dd className="big-value">{formatHours(draft.hours)}</dd>
            </div>
            <div>
              <dt>Afgelezen op</dt>
              <dd>{formatShortDate(draft.readingDate)}</dd>
            </div>
            <div>
              <dt>Foto van het display</dt>
              <dd>{photo ? <img className="photo-thumb" src={photo} alt="Uw foto van het display" /> : 'Geen foto'}</dd>
            </div>
          </dl>
          {ocr.result?.value != null && photo && Math.abs(ocr.result.value - draft.hours) > 0.001 && (
            <p className="ocr-warn">
              Let op: op de foto lazen wij {formatHours(ocr.result.value)}. Kijk of uw stand klopt.
            </p>
          )}
          {draft.confirmedLower && (
            <p className="subtle">U heeft bevestigd dat deze stand lager is dan de vorige stand.</p>
          )}
          <FormError message={submitError} />
          <div className="button-row">
            <button type="button" className="btn btn-primary" onClick={send} disabled={sending}>
              <Icon name="check" />
              {sending ? 'Bezig met versturen…' : 'Tellerstand versturen'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setStep('form')} disabled={sending}>
              <Icon name="edit" />
              Wijzigen
            </button>
          </div>
        </section>
      )}

      {step === 'form' && (
        <form className="card stack-sm" onSubmit={onSubmit} noValidate aria-label="Tellerstand invullen">
          <PhotoPicker
            id="meterPhoto"
            label="Foto van het display"
            hint="Houd de telefoon recht voor het display, zo dichtbij dat het getal goed te zien is. De app leest de stand dan voor u uit. U controleert het getal daarna zelf."
            value={photo}
            onChange={onPhoto}
          />
          {ocr.status === 'busy' && (
            <div className="ocr-box" role="status">
              <span className="spinner" aria-hidden="true" />
              <p>De app leest de stand uit de foto…</p>
            </div>
          )}
          {ocr.status === 'done' && ocr.result?.value != null && !ocr.dismissed && (
            <div className={`ocr-box ocr-found${ocr.accepted ? ' is-accepted' : ''}`} role="status">
              <div>
                <p className="ocr-label">Op de foto lezen wij:</p>
                <p className="ocr-value">{formatHours(ocr.result.value)}</p>
                {ocr.result.confidence < LOW_CONFIDENCE && (
                  <p className="ocr-warn">Wij weten het niet zeker. Vergelijk het getal goed met het display.</p>
                )}
              </div>
              {ocr.accepted ? (
                <p className="ocr-done">
                  <Icon name="check" size={22} /> Ingevuld. Controleer het getal hieronder.
                </p>
              ) : (
                <div className="button-row">
                  <button type="button" className="btn btn-primary" onClick={acceptOcr}>
                    <Icon name="check" />
                    Ja, dit getal invullen
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => setOcr((o) => ({ ...o, dismissed: true }))}>
                    Nee, ik vul zelf in
                  </button>
                </div>
              )}
            </div>
          )}
          {(ocr.status === 'error' || (ocr.status === 'done' && ocr.result?.value == null)) && (
            <div className="ocr-box ocr-none" role="status">
              <p>Wij konden de stand niet lezen op deze foto. Vul het getal zelf in, of maak een scherpere foto.</p>
            </div>
          )}
          <Field
            id="hours"
            label="Huidige tellerstand"
            hint="Neem het getal over zoals het op het display of de urenteller van het apparaat staat."
            error={errors.hours}
          >
            <div className="input-suffix">
              <input
                id="hours"
                name="hours"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  if (errors.hours) setErrors((er) => ({ ...er, hours: null }));
                }}
                aria-invalid={!!errors.hours}
                aria-describedby={describedBy('hours', true, errors.hours)}
              />
              <span className="suffix">uur</span>
            </div>
          </Field>
          <Field id="readingDate" label="Datum waarop u de stand heeft afgelezen" error={errors.date}>
            <input
              id="readingDate"
              type="date"
              className="input-short"
              max={today}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (errors.date) setErrors((er) => ({ ...er, date: null }));
              }}
              aria-invalid={!!errors.date}
              aria-describedby={describedBy('readingDate', false, errors.date)}
            />
          </Field>
          <button type="submit" className="btn btn-primary btn-block">
            Verder
            <Icon name="arrow-right" />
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
                  Afgelezen op {formatShortDate(r.readingDate)} · ontvangen op {formatDateTime(r.submittedAt)} · nr.{' '}
                  {r.reference}
                  {r.photo && ' · met foto'}
                  {r.confirmedLower && ' · lager dan de vorige stand, door u bevestigd'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {step === 'done' ? (
        <InfoNote>
          <p>
            Wij bevestigen hiermee alleen dat wij uw tellerstand hebben ontvangen. Of u een tegemoetkoming in de
            stroomkosten krijgt en hoe hoog die is, verschilt per zorgverzekeraar. Dit staat in de informatiebrief die u
            van ons kreeg bij de start van uw therapie.
          </p>
        </InfoNote>
      ) : (
        <StroomkostenInfo />
      )}
    </div>
  );
}
