import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Steps } from '../components/Steps';
import {
  Badge,
  CallButton,
  describedBy,
  ErrorState,
  Field,
  FormError,
  Loading,
  PageHeader,
  type BadgeTone,
} from '../components/ui';
import { errorMessage, useAsync, useData } from '../data/DataContext';
import { formatAddress, formatDate, formatDateTime } from '../data/format';
import type { DeathReport, DeathReportStatus, NewDeathReport, Relation, UploadedDocument } from '../data/types';
import {
  todayIso,
  validateCertificate,
  validateDateOfDeath,
  validateEmail,
  validatePhone,
  validateRequired,
} from '../data/validation';

export const relationLabel: Record<Relation, string> = {
  partner: 'Partner of echtgeno(o)t(e)',
  kind: 'Zoon of dochter',
  familie: 'Ander familielid',
  zorgverlener: 'Zorgverlener',
  anders: 'Anders',
};
const relations = Object.keys(relationLabel) as Relation[];

const statusLabel: Record<DeathReportStatus, string> = {
  ontvangen: 'Ontvangen',
  in_behandeling: 'In behandeling',
  afgehandeld: 'Afgehandeld',
};
const statusTone: Record<DeathReportStatus, BadgeTone> = {
  ontvangen: 'info',
  in_behandeling: 'warning',
  afgehandeld: 'success',
};

function fileSize(bytes: number) {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} kB`;
}

type Step = 'form' | 'summary' | 'done';

interface FormState {
  dateOfDeath: string;
  reporterName: string;
  relation: Relation | '';
  reporterPhone: string;
  reporterEmail: string;
  certificate: UploadedDocument | null;
  callAboutPickup: boolean;
  note: string;
}

type Errors = Partial<Record<'dateOfDeath' | 'reporterName' | 'relation' | 'reporterPhone' | 'reporterEmail' | 'certificate', string | null>>;

export function DeathReportScreen() {
  const { service, refresh } = useData();
  const navigate = useNavigate();
  const patient = useAsync((s) => s.patient.getPatient());
  const reports = useAsync((s) => s.patient.listDeathReports());
  const today = todayIso();
  const fileInput = useRef<HTMLInputElement>(null);

  const [f, setF] = useState<FormState>({
    dateOfDeath: '',
    reporterName: '',
    relation: '',
    reporterPhone: '',
    reporterEmail: '',
    certificate: null,
    callAboutPickup: true,
    note: '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const [step, setStep] = useState<Step>('form');
  const [sending, setSending] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<DeathReport | null>(null);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    if (k in errors) setErrors((e) => ({ ...e, [k]: null }));
  };

  if (patient.loading || reports.loading) return <Loading />;
  if (patient.error || reports.error)
    return (
      <div className="stack">
        <PageHeader title="Overlijden melden" back="/contact" />
        <ErrorState message={(patient.error ?? reports.error)!} onRetry={() => (patient.reload(), reports.reload())} />
      </div>
    );

  const p = patient.data!;
  const patientName = `${p.firstName} ${p.lastName}`;
  const open = reports.data?.find((r) => r.status !== 'afgehandeld');

  function onFile(file: File | undefined) {
    if (!file) return;
    const doc = { name: file.name, type: file.type, size: file.size };
    const err = validateCertificate(doc);
    setErrors((e) => ({ ...e, certificate: err }));
    if (!err) setF((x) => ({ ...x, certificate: doc }));
    if (fileInput.current) fileInput.current.value = '';
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Errors = {
      dateOfDeath: validateDateOfDeath(f.dateOfDeath, today),
      reporterName: validateRequired(f.reporterName, 'uw naam'),
      relation: f.relation ? null : 'Kies wat uw relatie is.',
      reporterPhone: validatePhone(f.reporterPhone),
      reporterEmail: f.reporterEmail.trim() ? validateEmail(f.reporterEmail) : null,
      certificate: validateCertificate(f.certificate),
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) {
      const first = Object.entries(next).find(([, v]) => v)?.[0];
      document.getElementById(first === 'relation' ? 'relation-group' : first === 'certificate' ? 'certificate-button' : first!)?.focus();
      return;
    }
    setSubmitError(null);
    setStep('summary');
  }

  async function send() {
    if (sending || !f.relation || !f.certificate) return;
    setSending(true);
    setSubmitError(null);
    try {
      const input: NewDeathReport = { ...f, relation: f.relation, certificate: f.certificate };
      const r = await service.patient.submitDeathReport(input);
      setReceipt(r);
      setStep('done');
      refresh();
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  const header = (
    <PageHeader
      title="Overlijden melden"
      back="/contact"
      intro="Gecondoleerd met uw verlies. Hier kunt u het overlijden aan ons doorgeven. Wij regelen de rest in alle rust met u."
    />
  );

  // Er loopt al een melding: status tonen in plaats van het formulier
  if (open && step !== 'done')
    return (
      <div className="stack">
        {header}
        <ReportStatus report={open} patientName={patientName} />
        <CallCard />
      </div>
    );

  return (
    <div className="stack">
      {header}
      <Steps current={step === 'done' ? 3 : step === 'summary' ? 2 : 1} labels={['Invullen', 'Controleren', 'Verstuurd']} />

      {step === 'done' && receipt && (
        <>
          <section className="card stack-sm condolence-card" role="status" aria-labelledby="done-heading">
            <h2 id="done-heading">Wij hebben uw melding ontvangen</h2>
            <p>
              Dank u wel dat u dit aan ons doorgeeft. Wij wensen u veel sterkte.
              <br />
              Ontvangstnummer: <strong className="mono">{receipt.reference}</strong>
            </p>
          </section>
          <NextSteps report={receipt} />
          <div className="button-row">
            <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
              <Icon name="home" />
              Naar het startscherm
            </button>
          </div>
        </>
      )}

      {step !== 'done' && (
        <section className="card card-flat stack-sm" aria-label="Het gaat om">
          <p className="subtle">Het gaat om</p>
          <p>
            <strong>{patientName}</strong>
            <br />
            {formatAddress(p.address)}
          </p>
        </section>
      )}

      {step === 'summary' && f.relation && f.certificate && (
        <section className="card stack-sm" aria-labelledby="summary-heading">
          <h2 id="summary-heading">Controleer en verstuur</h2>
          <dl className="facts">
            <div>
              <dt>Datum van overlijden</dt>
              <dd>{formatDate(f.dateOfDeath)}</dd>
            </div>
            <div>
              <dt>Gemeld door</dt>
              <dd>
                {f.reporterName.trim()}, {relationLabel[f.relation].toLowerCase()}
              </dd>
            </div>
            <div>
              <dt>Telefoonnummer</dt>
              <dd>{f.reporterPhone}</dd>
            </div>
            {f.reporterEmail.trim() && (
              <div>
                <dt>E-mailadres</dt>
                <dd>{f.reporterEmail}</dd>
              </div>
            )}
            <div>
              <dt>Overlijdensakte</dt>
              <dd>
                <span className="doc-chip">
                  <Icon name="doc" size={22} />
                  {f.certificate.name} <span className="subtle">({fileSize(f.certificate.size)})</span>
                </span>
              </dd>
            </div>
            <div>
              <dt>Ophalen van de apparatuur</dt>
              <dd>{f.callAboutPickup ? 'Bel mij om een moment af te spreken' : 'Niet bellen, ik neem zelf contact op'}</dd>
            </div>
            {f.note.trim() && (
              <div>
                <dt>Opmerking</dt>
                <dd>{f.note}</dd>
              </div>
            )}
          </dl>
          <FormError message={submitError} />
          <div className="button-row">
            <button type="button" className="btn btn-primary" onClick={send} disabled={sending}>
              <Icon name="check" />
              {sending ? 'Bezig met versturen…' : 'Melding versturen'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setStep('form')} disabled={sending}>
              <Icon name="edit" />
              Wijzigen
            </button>
          </div>
        </section>
      )}

      {step === 'form' && (
        <form className="card stack-sm" onSubmit={onSubmit} noValidate aria-label="Overlijden melden">
          <Field id="dateOfDeath" label="Datum van overlijden" error={errors.dateOfDeath}>
            <input
              id="dateOfDeath"
              type="date"
              className="input-short"
              max={today}
              value={f.dateOfDeath}
              onChange={(e) => set('dateOfDeath', e.target.value)}
              aria-invalid={!!errors.dateOfDeath}
              aria-describedby={describedBy('dateOfDeath', false, errors.dateOfDeath)}
            />
          </Field>

          <h2 className="h3 form-section">Uw gegevens</h2>
          <Field id="reporterName" label="Uw naam" error={errors.reporterName}>
            <input
              id="reporterName"
              autoComplete="name"
              value={f.reporterName}
              onChange={(e) => set('reporterName', e.target.value)}
              aria-invalid={!!errors.reporterName}
              aria-describedby={describedBy('reporterName', false, errors.reporterName)}
            />
          </Field>
          <fieldset
            id="relation-group"
            tabIndex={-1}
            className={`radio-group${errors.relation ? ' field-invalid' : ''}`}
            aria-describedby={errors.relation ? 'relation-error' : undefined}
          >
            <legend>Wat is uw relatie tot {p.firstName}?</legend>
            {relations.map((r) => (
              <label key={r} className={f.relation === r ? 'selected' : undefined}>
                <input type="radio" name="relation" checked={f.relation === r} onChange={() => set('relation', r)} />
                {relationLabel[r]}
              </label>
            ))}
            {errors.relation && (
              <p className="field-error" id="relation-error">
                <Icon name="alert" size={20} />
                {errors.relation}
              </p>
            )}
          </fieldset>
          <Field
            id="reporterPhone"
            label="Uw telefoonnummer"
            hint="Wij bellen u alleen over deze melding."
            error={errors.reporterPhone}
          >
            <input
              id="reporterPhone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={f.reporterPhone}
              onChange={(e) => set('reporterPhone', e.target.value)}
              aria-invalid={!!errors.reporterPhone}
              aria-describedby={describedBy('reporterPhone', true, errors.reporterPhone)}
            />
          </Field>
          <Field id="reporterEmail" label="Uw e-mailadres (niet verplicht)" error={errors.reporterEmail}>
            <input
              id="reporterEmail"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={f.reporterEmail}
              onChange={(e) => set('reporterEmail', e.target.value)}
              aria-invalid={!!errors.reporterEmail}
              aria-describedby={describedBy('reporterEmail', false, errors.reporterEmail)}
            />
          </Field>

          <h2 className="h3 form-section">Overlijdensakte</h2>
          <div className={`field${errors.certificate ? ' field-invalid' : ''}`}>
            <label htmlFor="certificate">Overlijdensakte toevoegen</label>
            <p className="field-hint" id="certificate-hint">
              Een foto of scan (pdf) is goed. U krijgt de akte van de gemeente of de uitvaartverzorger.
            </p>
            <input
              ref={fileInput}
              id="certificate"
              type="file"
              accept="application/pdf,image/*"
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => onFile(e.target.files?.[0])}
            />
            {f.certificate ? (
              <div className="doc-chosen">
                <span className="doc-chip">
                  <Icon name="doc" size={24} />
                  <span>
                    {f.certificate.name} <span className="subtle">({fileSize(f.certificate.size)})</span>
                  </span>
                </span>
                <div className="button-row">
                  <button type="button" className="btn btn-secondary" onClick={() => fileInput.current?.click()}>
                    Ander bestand kiezen
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => set('certificate', null)}>
                    <Icon name="x" />
                    Verwijderen
                  </button>
                </div>
              </div>
            ) : (
              <button
                id="certificate-button"
                type="button"
                className="btn btn-secondary btn-block photo-button"
                onClick={() => fileInput.current?.click()}
                aria-describedby={describedBy('certificate', true, errors.certificate)}
              >
                <Icon name="doc" size={26} />
                Akte kiezen of foto maken
              </button>
            )}
            {errors.certificate && (
              <p className="field-error" id="certificate-error" role="alert">
                <Icon name="alert" size={20} />
                {errors.certificate}
              </p>
            )}
            <p className="subtle">Heeft u de akte nog niet? Bel ons gerust, dan helpen wij u verder.</p>
          </div>

          <h2 className="h3 form-section">Apparatuur ophalen</h2>
          <p className="subtle">
            Wij halen de zuurstofapparatuur en de accessoires bij u op. U hoeft niets in te pakken.
          </p>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={f.callAboutPickup}
              onChange={(e) => set('callAboutPickup', e.target.checked)}
            />
            Bel mij om een moment af te spreken
          </label>
          <Field id="note" label="Wilt u nog iets kwijt? (niet verplicht)">
            <textarea id="note" rows={3} maxLength={1000} value={f.note} onChange={(e) => set('note', e.target.value)} />
          </Field>

          <button type="submit" className="btn btn-primary btn-block">
            Verder
            <Icon name="arrow-right" />
          </button>
        </form>
      )}

      {step !== 'done' && <CallCard />}
    </div>
  );
}

function NextSteps({ report }: { report: DeathReport }) {
  return (
    <section className="card stack-sm" aria-labelledby="next-heading">
      <h2 id="next-heading" className="h3">
        Wat gebeurt er nu?
      </h2>
      <ol className="next-steps">
        <li>Wij controleren de overlijdensakte en passen onze gegevens aan.</li>
        <li>Wij stoppen geplande leveringen en monteursbezoeken.</li>
        <li>
          {report.callAboutPickup
            ? `Wij bellen u op ${report.reporterPhone} om een moment af te spreken om de apparatuur op te halen.`
            : 'Wij halen de apparatuur op. Belt u ons als het u uitkomt, dan spreken wij een moment af.'}
        </li>
      </ol>
    </section>
  );
}

function ReportStatus({ report, patientName }: { report: DeathReport; patientName: string }) {
  return (
    <>
      <section className="card stack-sm" aria-labelledby="status-heading">
        <div className="card-top">
          <h2 id="status-heading" className="h3">
            Melding van overlijden
          </h2>
          <Badge tone={statusTone[report.status]}>{statusLabel[report.status]}</Badge>
        </div>
        <p>
          U meldde het overlijden van <strong>{patientName}</strong> op {formatDate(report.dateOfDeath)}.
        </p>
        <p className="subtle">
          Ontvangen op {formatDateTime(report.createdAt)} · nr. <span className="mono">{report.reference}</span>
        </p>
      </section>
      <NextSteps report={report} />
    </>
  );
}

function CallCard() {
  return (
    <section className="card call-card" aria-labelledby="death-call-heading">
      <h2 id="death-call-heading" className="h3">
        Liever persoonlijk contact?
      </h2>
      <p>U kunt het overlijden ook telefonisch aan ons doorgeven. Wij nemen er de tijd voor.</p>
      <CallButton block />
    </section>
  );
}
