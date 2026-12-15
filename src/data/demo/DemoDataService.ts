import type { DataService } from '../DataService';
import { formatAddress, formatIban } from '../format';
import {
  DataError,
  type AccessoryRequest,
  type CallbackRequest,
  type ChangeRequest,
  type ContactQuestion,
  type DeathReport,
  type NewDeathReport,
  type MeterReading,
  type NewMeterReading,
  type NewContactQuestion,
} from '../types';
import { accessoryCatalog, createDemoState, DEMO_STATE_VERSION, type DemoScenario, type DemoState } from './seed';

/**
 * Demo-implementatie van DataService.
 * Bewaart alle wijzigingen in localStorage, zodat ze na het vernieuwen van de pagina zichtbaar blijven.
 * Vervang deze klasse later door een implementatie die Westfalen-API's aanroept.
 */

const STORAGE_KEY = 'westfalen-demo-state';
const SETTINGS_KEY = 'westfalen-demo-settings';

export interface DemoSettings {
  simulateError: boolean;
  latencyMs: number;
}

const defaultSettings: DemoSettings = { simulateError: false, latencyMs: 350 };

export class DemoDataService implements DataService {
  private state: DemoState;

  constructor(private readonly storage: Storage = window.localStorage) {
    this.state = this.load();
  }

  /* ---------- opslag ---------- */

  private load(): DemoState {
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DemoState;
        if (parsed.version === DEMO_STATE_VERSION) return parsed;
      }
    } catch {
      /* beschadigde opslag: opnieuw beginnen */
    }
    const fresh = createDemoState();
    this.storage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    return fresh;
  }

  private save() {
    this.storage.setItem(STORAGE_KEY, JSON.stringify(this.state));
  }

  getSettings(): DemoSettings {
    try {
      return { ...defaultSettings, ...JSON.parse(this.storage.getItem(SETTINGS_KEY) ?? '{}') };
    } catch {
      return defaultSettings;
    }
  }

  setSettings(patch: Partial<DemoSettings>) {
    this.storage.setItem(SETTINGS_KEY, JSON.stringify({ ...this.getSettings(), ...patch }));
  }

  get scenario(): DemoScenario {
    return this.state.scenario;
  }

  reset(scenario: DemoScenario = 'standaard') {
    this.state = createDemoState(scenario);
    this.save();
  }

  /** Simuleert dat de backoffice openstaande wijzigingen verwerkt. */
  processPendingChanges(): number {
    let n = 0;
    for (const c of this.state.changeRequests) {
      if (c.status !== 'in_behandeling') continue;
      c.status = 'verwerkt';
      c.processedAt = new Date().toISOString();
      if (c.field === 'address' && c.newAddress) this.state.patient.address = c.newAddress;
      if (c.field === 'phone') this.state.patient.phone = c.newValue;
      if (c.field === 'email') this.state.patient.email = c.newValue;
      if (c.field === 'iban') this.state.patient.iban = c.newValue;
      n++;
    }
    for (const d of this.state.deathReports) {
      if (d.status !== 'afgehandeld') {
        d.status = d.status === 'ontvangen' ? 'in_behandeling' : 'afgehandeld';
        n++;
      }
    }
    for (const c of this.state.callbacks) {
      if (c.status === 'ontvangen') {
        c.status = 'gebeld';
        n++;
      }
    }
    for (const r of this.state.accessoryRequests) {
      if (r.status === 'aanvraag_ontvangen') {
        r.status = 'in_behandeling';
        n++;
      }
    }
    this.save();
    return n;
  }

  /* ---------- hulpfuncties ---------- */

  private async run<T>(fn: () => T): Promise<T> {
    const { simulateError, latencyMs } = this.getSettings();
    await new Promise((r) => setTimeout(r, latencyMs));
    if (simulateError) {
      throw new DataError(
        'Er is geen verbinding met Westfalen Medical. Controleer uw internet en probeer het opnieuw.',
      );
    }
    // Kopie teruggeven, zodat schermen de opgeslagen staat niet per ongeluk wijzigen.
    return structuredClone(fn());
  }

  private nextId(prefix: string): string {
    this.state.counter += 1;
    return `${prefix}-${new Date().getFullYear()}-${String(this.state.counter).padStart(4, '0')}`;
  }

  /* ---------- domeinen ---------- */

  appointments = {
    listAppointments: () =>
      this.run(() =>
        [...this.state.appointments].sort((a, b) =>
          (a.date ?? `${a.expectedMonth}-99`).localeCompare(b.date ?? `${b.expectedMonth}-99`),
        ),
      ),

    getAppointment: (id: string) =>
      this.run(() => {
        const a = this.state.appointments.find((x) => x.id === id);
        if (!a) throw new DataError('Deze afspraak is niet gevonden. Misschien is deze verwijderd.', 'not_found');
        return a;
      }),

    submitFeedback: (id: string, input: { rating: 'goed' | 'gaat_wel' | 'niet_goed'; comment: string }) =>
      this.run(() => {
        const a = this.state.appointments.find((x) => x.id === id);
        if (!a) throw new DataError('Deze afspraak is niet gevonden.', 'not_found');
        if (a.status !== 'afgerond')
          throw new DataError('U kunt pas een reactie geven als het bezoek is afgerond.', 'validation');
        if (a.feedback) return a; // al ontvangen: niet dubbel registreren
        a.feedback = { rating: input.rating, comment: input.comment.trim(), submittedAt: new Date().toISOString() };
        this.save();
        return a;
      }),
  };

  devices = {
    listDevices: () => this.run(() => this.state.devices),

    listMeterReadings: (deviceId: string) =>
      this.run(() =>
        this.state.meterReadings
          .filter((r) => r.deviceId === deviceId)
          .sort((a, b) => b.readingDate.localeCompare(a.readingDate) || b.submittedAt.localeCompare(a.submittedAt)),
      ),

    submitMeterReading: (input: NewMeterReading) =>
      this.run(() => {
        // Zelfde inzending nogmaals ontvangen (bijv. dubbel tikken of opnieuw proberen): niet opnieuw registreren.
        const existingId = this.state.submissionKeys[input.idempotencyKey];
        const existing = existingId && this.state.meterReadings.find((r) => r.id === existingId);
        if (existing) return existing;
        if (!this.state.devices.some((d) => d.id === input.deviceId))
          throw new DataError('Dit apparaat is niet gevonden.', 'not_found');
        if (!Number.isFinite(input.hours) || input.hours <= 0)
          throw new DataError('De tellerstand is ongeldig.', 'validation');
        const reading: MeterReading = {
          id: crypto.randomUUID(),
          deviceId: input.deviceId,
          hours: input.hours,
          readingDate: input.readingDate,
          submittedAt: new Date().toISOString(),
          reference: this.nextId('TS'),
          confirmedLower: input.confirmedLower,
          photo: input.photo ?? null,
        };
        this.state.meterReadings.push(reading);
        this.state.submissionKeys[input.idempotencyKey] = reading.id;
        this.save();
        return reading;
      }),
  };

  orders = {
    listAccessories: (deviceId: string) =>
      this.run(() => accessoryCatalog.filter((a) => a.deviceIds.includes(deviceId))),

    listAccessoryRequests: () =>
      this.run(() => [...this.state.accessoryRequests].sort((a, b) => b.createdAt.localeCompare(a.createdAt))),

    submitAccessoryRequest: (input: { deviceId: string; items: { accessoryId: string; quantity: number }[] }) =>
      this.run(() => {
        const items = input.items
          .filter((i) => i.quantity > 0)
          .map((i) => {
            const acc = accessoryCatalog.find((a) => a.id === i.accessoryId && a.deviceIds.includes(input.deviceId));
            if (!acc) throw new DataError('Een gekozen accessoire past niet bij dit apparaat.', 'validation');
            if (i.quantity > acc.maxQuantity)
              throw new DataError(`U kunt maximaal ${acc.maxQuantity} keer "${acc.name}" aanvragen.`, 'validation');
            return { accessoryId: acc.id, name: acc.name, quantity: i.quantity };
          });
        if (items.length === 0) throw new DataError('Kies minimaal één accessoire.', 'validation');
        const request: AccessoryRequest = {
          id: crypto.randomUUID(),
          requestNumber: this.nextId('AV'),
          deviceId: input.deviceId,
          items,
          deliveryAddress: structuredClone(this.state.patient.address),
          status: 'aanvraag_ontvangen',
          createdAt: new Date().toISOString(),
        };
        this.state.accessoryRequests.push(request);
        this.save();
        return request;
      }),
  };

  contact = {
    listQuestions: () =>
      this.run(() => [...this.state.questions].sort((a, b) => b.createdAt.localeCompare(a.createdAt))),

    submitQuestion: (input: NewContactQuestion) =>
      this.run(() => {
        const q: ContactQuestion = {
          id: crypto.randomUUID(),
          reference: this.nextId('VR'),
          subject: input.subject,
          message: input.message.trim(),
          createdAt: new Date().toISOString(),
          status: 'ontvangen',
          photo: input.photo ?? null,
          urgency: input.urgency ?? 'normaal',
          subjectSuggested: input.subjectSuggested ?? false,
        };
        this.state.questions.push(q);
        this.save();
        return q;
      }),

    listCallbacks: () =>
      this.run(() => [...this.state.callbacks].sort((a, b) => b.createdAt.localeCompare(a.createdAt))),

    requestCallback: (input: { phone: string; dayPart: CallbackRequest['dayPart'] }) =>
      this.run(() => {
        if (this.state.callbacks.some((c) => c.status === 'ontvangen'))
          throw new DataError('U heeft al gevraagd om teruggebeld te worden. Wij bellen u zo snel mogelijk.', 'conflict');
        const c: CallbackRequest = {
          id: crypto.randomUUID(),
          reference: this.nextId('TB'),
          phone: input.phone.trim(),
          dayPart: input.dayPart,
          createdAt: new Date().toISOString(),
          status: 'ontvangen',
        };
        this.state.callbacks.push(c);
        this.save();
        return c;
      }),
  };

  patient = {
    getPatient: () => this.run(() => this.state.patient),

    listChangeRequests: () =>
      this.run(() => [...this.state.changeRequests].sort((a, b) => b.createdAt.localeCompare(a.createdAt))),

    listDeathReports: () =>
      this.run(() => [...this.state.deathReports].sort((a, b) => b.createdAt.localeCompare(a.createdAt))),

    submitDeathReport: (input: NewDeathReport) =>
      this.run(() => {
        if (this.state.deathReports.some((d) => d.status !== 'afgehandeld'))
          throw new DataError(
            'Er is al een melding van overlijden ontvangen. Wij nemen contact met u op. Heeft u vragen? Bel ons.',
            'conflict',
          );
        if (!input.certificate?.name) throw new DataError('Voeg de overlijdensakte toe.', 'validation');
        const d: DeathReport = {
          ...input,
          reporterName: input.reporterName.trim(),
          reporterPhone: input.reporterPhone.trim(),
          reporterEmail: input.reporterEmail.trim(),
          note: input.note.trim(),
          id: crypto.randomUUID(),
          reference: this.nextId('OV'),
          status: 'ontvangen',
          createdAt: new Date().toISOString(),
        };
        this.state.deathReports.push(d);
        this.save();
        return d;
      }),

    submitChangeRequest: (input: Parameters<DataService['patient']['submitChangeRequest']>[0]) =>
      this.run(() => {
        if (this.state.changeRequests.some((c) => c.field === input.field && c.status === 'in_behandeling'))
          throw new DataError(
            'Er wordt al een wijziging van dit gegeven verwerkt. Wacht tot die klaar is.',
            'conflict',
          );
        const p = this.state.patient;
        const change: ChangeRequest =
          input.field === 'address'
            ? {
                id: crypto.randomUUID(),
                field: 'address',
                oldValue: formatAddress(p.address),
                newValue: formatAddress(input.address),
                newAddress: input.address,
                status: 'in_behandeling',
                createdAt: new Date().toISOString(),
                processedAt: null,
              }
            : {
                id: crypto.randomUUID(),
                field: input.field,
                oldValue: input.field === 'phone' ? p.phone : input.field === 'iban' ? p.iban : p.email,
                newValue: input.field === 'iban' ? formatIban(input.value) : input.value.trim(),
                status: 'in_behandeling',
                createdAt: new Date().toISOString(),
                processedAt: null,
              };
        this.state.changeRequests.push(change);
        this.save();
        return change;
      }),
  };
}
