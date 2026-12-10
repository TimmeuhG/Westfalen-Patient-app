/**
 * FICTIEVE demonstratiegegevens. Bevat geen echte patiënt- of apparaatgegevens.
 * Datums worden berekend ten opzichte van het moment waarop de demo voor het eerst start,
 * zodat afspraken altijd in de toekomst liggen.
 */
import type {
  Accessory,
  AccessoryRequest,
  Appointment,
  ChangeRequest,
  ContactQuestion,
  Device,
  MeterReading,
  Patient,
} from '../types';

export type DemoScenario = 'standaard' | 'leeg' | 'een_apparaat';

export interface DemoState {
  version: number;
  scenario: DemoScenario;
  patient: Patient;
  appointments: Appointment[];
  devices: Device[];
  meterReadings: MeterReading[];
  accessoryRequests: AccessoryRequest[];
  questions: ContactQuestion[];
  changeRequests: ChangeRequest[];
  /** idempotencyKey → id van de geregistreerde tellerstand */
  submissionKeys: Record<string, string>;
  counter: number;
}

export const DEMO_STATE_VERSION = 2;

function isoDate(offsetDays: number, from = new Date()): string {
  const d = new Date(from);
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isoDateTime(offsetDays: number, hour: number, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

/** 'YYYY-MM' van de maand over n maanden */
function monthOffset(n: number): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Volgende werkdag op of na de offset (geen leveringen in het weekend). */
function workday(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return isoDate(0, d);
}

export const demoPatient: Patient = {
  id: 'demo-patient-001',
  firstName: 'Johanna',
  lastName: 'de Vries-Bakker',
  address: { street: 'Lindelaan 14', postalCode: '7411 AB', city: 'Deventer' },
  phone: '06 12345678',
  email: 'j.devries@voorbeeld.nl',
};

export const DEVICE_CONCENTRATOR = 'dev-con-01';
export const DEVICE_PORTABLE = 'dev-por-01';

export function createDemoState(scenario: DemoScenario = 'standaard'): DemoState {
  const base: DemoState = {
    version: DEMO_STATE_VERSION,
    scenario,
    patient: structuredClone(demoPatient),
    appointments: [],
    devices: [],
    meterReadings: [],
    accessoryRequests: [],
    questions: [],
    changeRequests: [],
    submissionKeys: {},
    counter: 1000,
  };
  if (scenario === 'leeg') return base;

  base.devices = [
    {
      id: DEVICE_CONCENTRATOR,
      name: 'Zuurstofconcentrator (thuis)',
      model: 'AeroHome 5 (demo)',
      serialNumber: 'DEMO-CON-204518',
      nextMaintenanceDate: workday(5),
    },
    {
      id: DEVICE_PORTABLE,
      name: 'Draagbare zuurstofconcentrator',
      model: 'AeroGo mini (demo)',
      serialNumber: 'DEMO-POR-883072',
      nextMaintenanceDate: null,
    },
  ];

  const home = structuredClone(demoPatient.address);
  const slotDate = workday(5);
  const movedFrom = workday(12);

  base.appointments = [
    {
      id: 'apt-lev-1',
      type: 'zuurstoflevering',
      date: workday(3),
      expectedMonth: null,
      timeSlot: { from: '08:00', to: '12:00' },
      status: 'gepland',
      completedAt: null,
      description: 'Levering van zuurstofcilinders voor onderweg.',
      visitAddress: home,
    },
    {
      id: 'apt-mon-1',
      type: 'onderhoud',
      date: slotDate,
      expectedMonth: null,
      timeSlot: { from: '10:00', to: '12:00' },
      status: 'gepland',
      completedAt: null,
      description:
        'De monteur controleert uw zuurstofconcentrator, vervangt de filters en meet of het apparaat goed werkt. Het bezoek duurt ongeveer een half uur.',
      deviceId: DEVICE_CONCENTRATOR,
      visitAddress: home,
    },
    {
      id: 'apt-mon-2',
      type: 'jaarcontrole',
      date: workday(19),
      expectedMonth: null,
      timeSlot: null,
      status: 'gewijzigd',
      completedAt: null,
      description: 'Jaarlijkse controle van uw draagbare concentrator en de accu.',
      deviceId: DEVICE_PORTABLE,
      visitAddress: home,
      previous: { date: movedFrom, timeSlot: { from: '13:00', to: '15:00' } },
    },
    {
      id: 'apt-mon-3',
      type: 'onderhoud',
      date: null,
      expectedMonth: monthOffset(3),
      timeSlot: null,
      status: 'gepland',
      completedAt: null,
      description: 'Periodiek onderhoud van uw zuurstofconcentrator.',
      deviceId: DEVICE_CONCENTRATOR,
      visitAddress: home,
    },
    {
      id: 'apt-mon-4',
      type: 'jaarcontrole',
      date: workday(26),
      expectedMonth: null,
      timeSlot: { from: '08:00', to: '10:00' },
      status: 'geannuleerd',
      completedAt: null,
      description: 'Jaarlijkse controle van uw zuurstofconcentrator.',
      deviceId: DEVICE_CONCENTRATOR,
      visitAddress: home,
      cancellationNote: 'Deze controle is samengevoegd met het onderhoudsbezoek. U hoeft niets te doen.',
    },
    {
      id: 'apt-mon-0',
      type: 'eerste_controle',
      date: workday(-45),
      expectedMonth: null,
      timeSlot: { from: '09:00', to: '11:00' },
      status: 'afgerond',
      completedAt: new Date(`${workday(-45)}T09:52:00`).toISOString(),
      description: 'Eerste controle na de start van uw zuurstoftherapie.',
      deviceId: DEVICE_CONCENTRATOR,
      visitAddress: home,
    },
    {
      id: 'apt-lev-0',
      type: 'zuurstoflevering',
      date: workday(-17),
      expectedMonth: null,
      timeSlot: { from: '13:00', to: '17:00' },
      status: 'afgerond',
      completedAt: new Date(`${workday(-17)}T14:37:00`).toISOString(),
      description: 'Levering van zuurstofcilinders voor onderweg.',
      visitAddress: home,
    },
  ];

  base.meterReadings = [
    {
      id: 'mr-001',
      deviceId: DEVICE_CONCENTRATOR,
      hours: 12480,
      readingDate: isoDate(-31),
      submittedAt: isoDateTime(-31, 10, 12),
      reference: 'TS-2026-0981',
      confirmedLower: false,
    },
  ];

  if (scenario === 'een_apparaat') {
    base.devices = base.devices.filter((d) => d.id === DEVICE_CONCENTRATOR);
    base.appointments = base.appointments.filter((a) => a.deviceId !== DEVICE_PORTABLE);
  }

  base.changeRequests = [
    {
      id: 'chg-000',
      field: 'phone',
      oldValue: '0570 123456',
      newValue: '06 12345678',
      status: 'verwerkt',
      createdAt: isoDateTime(-60, 9, 30),
      processedAt: isoDateTime(-58, 11, 5),
    },
  ];

  return base;
}

/** Vaste catalogus van accessoires (fictief). */
export const accessoryCatalog: Accessory[] = [
  {
    id: 'acc-neusbril',
    name: 'Neusbril (zuurstofbril)',
    description: 'Zachte neusbril met slangetje van 2 meter. Vervang deze elke 2 tot 4 weken.',
    deviceIds: [DEVICE_CONCENTRATOR, DEVICE_PORTABLE],
    maxQuantity: 6,
    unit: 'stuk',
  },
  {
    id: 'acc-slang-7',
    name: 'Verlengslang 7,5 meter',
    description: 'Zuurstofslang om vrij door uw huis te bewegen. Inclusief koppelstuk.',
    deviceIds: [DEVICE_CONCENTRATOR],
    maxQuantity: 2,
    unit: 'stuk',
  },
  {
    id: 'acc-bevochtiger',
    name: 'Bevochtigerpot',
    description: 'Maakt de zuurstof vochtiger, zodat uw neus minder uitdroogt.',
    deviceIds: [DEVICE_CONCENTRATOR],
    maxQuantity: 2,
    unit: 'stuk',
  },
  {
    id: 'acc-filter',
    name: 'Stoffilters (set van 2)',
    description: 'Vervangende filters voor de luchtinlaat. Spoel het filter wekelijks uit.',
    deviceIds: [DEVICE_CONCENTRATOR],
    maxQuantity: 2,
    unit: 'set',
  },
  {
    id: 'acc-draagtas',
    name: 'Draagtas',
    description: 'Stevige schoudertas voor uw draagbare concentrator.',
    deviceIds: [DEVICE_PORTABLE],
    maxQuantity: 1,
    unit: 'stuk',
  },
  {
    id: 'acc-autolader',
    name: 'Autolader',
    description: 'Laadt het apparaat op via de sigarettenaansteker van de auto.',
    deviceIds: [DEVICE_PORTABLE],
    maxQuantity: 1,
    unit: 'stuk',
  },
];
