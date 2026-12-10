import { useState, type FormEvent, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import {
  Badge,
  describedBy,
  EmptyState,
  ErrorState,
  Field,
  FormError,
  InfoNote,
  Loading,
  PageHeader,
  Success,
} from '../components/ui';
import { errorMessage, useAsync, useData } from '../data/DataContext';
import { changeFieldLabel, changeStatusLabel, formatDateTime } from '../data/format';
import type { ChangeField, ChangeRequest, Patient } from '../data/types';
import {
  normalizePostalCode,
  validateEmail,
  validatePhone,
  validatePostalCode,
  validateRequired,
} from '../data/validation';
import { DemoPanel } from './DemoPanel';
import { DeathReportLink } from './ContactScreen';
import { InstallHint } from '../components/InstallHint';

export function ProfileScreen() {
  const patient = useAsync((s) => s.patient.getPatient());
  const changes = useAsync((s) => s.patient.listChangeRequests());
  const [editing, setEditing] = useState<ChangeField | null>(null);
  const [done, setDone] = useState<ChangeRequest | null>(null);

  const pending = (f: ChangeField) => changes.data?.find((c) => c.field === f && c.status === 'in_behandeling');
  const p = patient.data;

  return (
    <div className="stack">
      <PageHeader title="Profiel" intro="Uw gegevens zoals die bij Westfalen Medical bekend zijn." />
      {patient.loading && <Loading />}
      {patient.error && <ErrorState message={patient.error} onRetry={patient.reload} />}

      {done && (
        <Success title="Uw wijziging is doorgegeven">
          <p>
            Wij verwerken de wijziging van uw {changeFieldLabel[done.field].toLowerCase()}. U ziet hieronder de status.
            Status nu: <strong>{changeStatusLabel[done.status]}</strong>.
          </p>
        </Success>
      )}

      {p && (
        <section className="card stack-sm" aria-labelledby="data-heading">
          <h2 id="data-heading">Mijn gegevens</h2>
          <dl className="facts facts-profile">
            <div>
              <dt>Naam</dt>
              <dd>
                {p.firstName} {p.lastName}
              </dd>
            </div>
          </dl>

          <ProfileItem
            label="Adres"
            field="address"
            value={
              <>
                {p.address.street}
                <br />
                {p.address.postalCode}
              </>
            }
            extra={
              <dl className="facts">
                <div>
                  <dt>Woonplaats</dt>
                  <dd>{p.address.city}</dd>
                </div>
              </dl>
            }
            pending={pending('address')}
            editing={editing}
            setEditing={setEditing}
            patient={p}
            onDone={setDone}
          />
          <ProfileItem
            label="Telefoonnummer"
            field="phone"
            value={p.phone}
            pending={pending('phone')}
            editing={editing}
            setEditing={setEditing}
            patient={p}
            onDone={setDone}
          />
          <ProfileItem
            label="E-mailadres"
            field="email"
            value={p.email}
            pending={pending('email')}
            editing={editing}
            setEditing={setEditing}
            patient={p}
            onDone={setDone}
          />
          <p className="subtle">Is uw naam niet juist? Bel ons, dan passen wij die aan.</p>
        </section>
      )}

      <section className="stack-sm" aria-labelledby="changes-heading">
        <h2 id="changes-heading">Doorgegeven wijzigingen</h2>
        {changes.loading && <Loading />}
        {changes.error && <ErrorState message={changes.error} onRetry={changes.reload} />}
        {changes.data && changes.data.length === 0 && (
          <EmptyState icon="edit" title="U heeft nog geen wijzigingen doorgegeven" />
        )}
        {changes.data?.map((c) => (
          <article key={c.id} className="card" aria-label={`Wijziging ${changeFieldLabel[c.field]}`}>
            <div className="card-top">
              <h3>{changeFieldLabel[c.field]}</h3>
              <Badge tone={c.status === 'verwerkt' ? 'success' : 'warning'}>{changeStatusLabel[c.status]}</Badge>
            </div>
            <p>
              Nieuw: <strong>{c.newValue}</strong>
              <br />
              <span className="subtle">Was: {c.oldValue}</span>
            </p>
            <p className="subtle">
              Doorgegeven op {formatDateTime(c.createdAt)}
              {c.processedAt && <> · verwerkt op {formatDateTime(c.processedAt)}</>}
            </p>
          </article>
        ))}
      </section>

      <InstallHint />
      <DeathReportLink />

      <DemoPanel />
    </div>
  );
}

function ProfileItem({
  label,
  field,
  value,
  extra,
  pending,
  editing,
  setEditing,
  patient,
  onDone,
}: {
  label: string;
  field: ChangeField;
  value: ReactNode;
  extra?: ReactNode;
  pending?: ChangeRequest;
  editing: ChangeField | null;
  setEditing: (f: ChangeField | null) => void;
  patient: Patient;
  onDone: (c: ChangeRequest) => void;
}) {
  const isEditing = editing === field;
  return (
    <div className="profile-item">
      <div className="profile-row">
        <div>
          <p className="profile-label">
            {label}
            {field === 'address' && pending ? ' (huidig geregistreerd)' : ''}
          </p>
          <p className="profile-value">{value}</p>
          {extra}
        </div>
        {!pending && !isEditing && (
          <button type="button" className="btn btn-secondary btn-small" onClick={() => setEditing(field)}>
            <Icon name="edit" />
            Wijzigen<span className="sr-only"> {label.toLowerCase()}</span>
          </button>
        )}
      </div>
      {pending && (
        <InfoNote>
          <p>
            <strong>Wijziging in behandeling.</strong> U gaf door: {pending.newValue}.
            {field === 'address'
              ? ' Tot de wijziging is verwerkt, gebruiken wij het huidige adres hierboven, ook voor leveringen.'
              : ' Tot de wijziging is verwerkt, gebruiken wij het huidige gegeven hierboven.'}
          </p>
        </InfoNote>
      )}
      {isEditing && (
        <ChangeForm
          field={field}
          patient={patient}
          onCancel={() => setEditing(null)}
          onDone={(c) => {
            setEditing(null);
            onDone(c);
          }}
        />
      )}
    </div>
  );
}

function ChangeForm({
  field,
  patient,
  onCancel,
  onDone,
}: {
  field: ChangeField;
  patient: Patient;
  onCancel: () => void;
  onDone: (c: ChangeRequest) => void;
}) {
  const { service, refresh } = useData();
  const [street, setStreet] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [city, setCity] = useState('');
  const [value, setValue] = useState('');
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    let next: Record<string, string | null>;
    if (field === 'address') {
      next = {
        street: validateRequired(street, 'uw straat en huisnummer'),
        postalCode: validatePostalCode(postalCode),
        city: validateRequired(city, 'uw woonplaats'),
      };
      if (!next.street && !next.postalCode && !next.city) {
        const same =
          street.trim().toLowerCase() === patient.address.street.toLowerCase() &&
          normalizePostalCode(postalCode) === patient.address.postalCode;
        if (same) next.street = 'Dit is hetzelfde adres als uw huidige adres.';
      }
    } else {
      const err = field === 'phone' ? validatePhone(value) : validateEmail(value);
      const current = field === 'phone' ? patient.phone : patient.email;
      next = {
        value:
          err ??
          (value.trim().toLowerCase() === current.toLowerCase() ? 'Dit is hetzelfde als uw huidige gegeven.' : null),
      };
    }
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    setSending(true);
    setSubmitError(null);
    try {
      const c = await service.patient.submitChangeRequest(
        field === 'address'
          ? {
              field,
              address: { street: street.trim(), postalCode: normalizePostalCode(postalCode), city: city.trim() },
            }
          : { field, value: value.trim() },
      );
      refresh();
      onDone(c);
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  const clear = (k: string) => errors[k] && setErrors((e) => ({ ...e, [k]: null }));

  return (
    <form
      className="change-form stack-sm"
      onSubmit={onSubmit}
      noValidate
      aria-label={`${changeFieldLabel[field]} wijzigen`}
    >
      <FormError message={submitError} />
      {field === 'address' ? (
        <>
          <p>Vul uw nieuwe adres in. Wij verwerken de wijziging zo snel mogelijk.</p>
          <Field id="street" label="Straat en huisnummer" error={errors.street}>
            <input
              id="street"
              autoComplete="street-address"
              value={street}
              onChange={(e) => {
                setStreet(e.target.value);
                clear('street');
              }}
              aria-invalid={!!errors.street}
              aria-describedby={describedBy('street', false, errors.street)}
            />
          </Field>
          <Field id="postalCode" label="Postcode" error={errors.postalCode}>
            <input
              id="postalCode"
              autoComplete="postal-code"
              value={postalCode}
              onChange={(e) => {
                setPostalCode(e.target.value);
                clear('postalCode');
              }}
              aria-invalid={!!errors.postalCode}
              aria-describedby={describedBy('postalCode', false, errors.postalCode)}
              className="input-short"
            />
          </Field>
          <Field id="city" label="Woonplaats" error={errors.city}>
            <input
              id="city"
              autoComplete="address-level2"
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                clear('city');
              }}
              aria-invalid={!!errors.city}
              aria-describedby={describedBy('city', false, errors.city)}
            />
          </Field>
        </>
      ) : (
        <Field id={`new-${field}`} label={`Nieuw ${changeFieldLabel[field].toLowerCase()}`} error={errors.value}>
          <input
            id={`new-${field}`}
            type={field === 'phone' ? 'tel' : 'email'}
            autoComplete={field === 'phone' ? 'tel' : 'email'}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              clear('value');
            }}
            aria-invalid={!!errors.value}
            aria-describedby={describedBy(`new-${field}`, false, errors.value)}
          />
        </Field>
      )}
      <div className="button-row">
        <button type="submit" className="btn btn-primary" disabled={sending}>
          <Icon name="check" />
          {sending ? 'Bezig met versturen…' : 'Wijziging doorgeven'}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          Annuleren
        </button>
      </div>
    </form>
  );
}
