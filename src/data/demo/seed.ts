/**
 * FICTIEVE demonstratiegegevens. Bevat geen echte patiënt- of apparaatgegevens.
 * Datums worden berekend ten opzichte van het moment waarop de demo voor het eerst start,
 * zodat afspraken altijd in de toekomst liggen.
 */
import type {
  Accessory,
  AccessoryRequest,
  CallbackRequest,
  Appointment,
  ChangeRequest,
  ContactQuestion,
  DeathReport,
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
  callbacks: CallbackRequest[];
  deathReports: DeathReport[];
  changeRequests: ChangeRequest[];
  /** idempotencyKey → id van de geregistreerde tellerstand */
  submissionKeys: Record<string, string>;
  counter: number;
}

export const DEMO_STATE_VERSION = 8;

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
  // Fictief: geldig opgebouwd test-IBAN (bankcode TEST bestaat niet) en fictieve BSN-cijfers
  iban: 'NL13 TEST 0123 4567 89',
  bsnLast4: '9872',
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
    callbacks: [],
    deathReports: [],
    changeRequests: [],
    submissionKeys: {},
    counter: 1000,
  };
  if (scenario === 'leeg') return base;

  // Apparatuur zoals Westfalen Medical die levert (zie westfalenmedical.nl, 'Onderweg met zuurstof').
  // Serienummers zijn fictief.
  base.devices = [
    {
      id: DEVICE_CONCENTRATOR,
      name: 'Stationaire zuurstofconcentrator',
      model: 'DeVilbiss C525',
      serialNumber: 'DEMO-CON-204518',
      kind: 'stationair',
      summary: 'Haalt zuurstof uit de lucht in huis. Staat vast op één plek en werkt op het stopcontact.',
      // Productfoto's uit de webshop van Westfalen Medical (westfalenmedical.com/zuurstof), met toestemming.
      image: {
        src: 'img/webshop/c525.jpg',
        alt: 'DeVilbiss C525 zuurstofconcentrator',
        fallbackSrc: 'img/apparatuur/stationaire-concentrator.svg',
      },
      nextMaintenanceDate: workday(5),
      // Voorbeelduitleg voor de demo; definitieve teksten komen van Westfalen Medical.
      tips: [
        {
          title: 'Een goede plek',
          text: 'Laat ruimte rond het apparaat, zodat het lucht kan aanzuigen. Zet het niet tegen een gordijn of vlak naast de verwarming.',
        },
        {
          title: 'Filter schoonhouden',
          text: 'Maak het filter schoon zoals in de gebruiksaanwijzing staat. Weet u niet hoe? Bel ons, wij leggen het uit.',
        },
        {
          title: 'Hoort u een alarm?',
          text: 'Kijk of de stekker goed in het stopcontact zit. Blijft het alarm afgaan? Bel ons direct.',
        },
      ],
    },
    {
      id: DEVICE_PORTABLE,
      name: 'Mobiele zuurstofconcentrator',
      model: 'Inogen Rove 6',
      serialNumber: 'DEMO-POR-883072',
      kind: 'mobiel',
      summary: 'Draagbaar apparaat voor onderweg. Werkt op een oplaadbare accu en geeft zuurstof bij elke inademing.',
      image: {
        src: 'img/webshop/rove6.jpg',
        alt: 'Inogen Rove 6 met accu',
        fallbackSrc: 'img/apparatuur/mobiele-concentrator.svg',
      },
      nextMaintenanceDate: null,
      tips: [
        {
          title: 'Accu opladen',
          text: 'Laad de accu na gebruik op, thuis via het stopcontact of onderweg in de auto. Zo is het apparaat klaar voor de volgende keer.',
        },
        {
          title: 'Op reis of vliegen',
          text: 'Gaat u op reis of met het vliegtuig? Bel ons ruim van tevoren. Wij helpen u met de voorbereiding.',
        },
        {
          title: 'Filter schoonhouden',
          text: 'Maak het filter schoon zoals in de gebruiksaanwijzing staat. Weet u niet hoe? Bel ons.',
        },
      ],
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
      description: 'Jaarlijkse controle van uw mobiele concentrator en de accu.',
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
/**
 * Accessoires die vallen onder de vergoede zorg (zie westfalenmedical.nl, 'Bestelling zuurstof').
 * Comfortartikelen en extra accu's lopen via de webshop van Westfalen Medical.
 */
export const accessoryCatalog: Accessory[] = [
  {
    id: 'acc-neusbril',
    name: 'Neusbril',
    description: 'Intersurgical neusbril voor volwassenen. Zacht slangetje met twee neusstukjes. Wij adviseren de neusbril één keer per week te vervangen.',
    deviceIds: [DEVICE_CONCENTRATOR, DEVICE_PORTABLE],
    maxQuantity: 8,
    unit: 'stuk',
    image: { src: 'img/webshop/neusbril.jpg', alt: 'Intersurgical neusbril voor volwassenen', fallbackSrc: 'img/apparatuur/neusbril.svg' },
  },
  {
    id: 'acc-bevochtiger',
    name: 'Bevochtiger',
    description: 'Waterpotje tussen de concentrator en de slang. Maakt de zuurstof vochtiger, zodat uw neus en keel minder uitdrogen. Vul het met steriel water.',
    deviceIds: [DEVICE_CONCENTRATOR],
    maxQuantity: 2,
    unit: 'stuk',
    image: { src: 'img/webshop/bevochtiger.jpg', alt: 'Bevochtiger met doorzichtig waterpotje' },
  },
  {
    id: 'acc-slang',
    name: 'Zuurstofslang 12 meter',
    description: 'Doorzichtige verlengslang tussen apparaat en neusbril, zodat u vrij door uw huis kunt lopen.',
    deviceIds: [DEVICE_CONCENTRATOR],
    maxQuantity: 2,
    unit: 'stuk',
    image: { src: 'img/webshop/slang.jpg', alt: 'Opgerolde doorzichtige zuurstofslang', fallbackSrc: 'img/apparatuur/zuurstofslang.svg' },
  },
  {
    id: 'acc-connector',
    name: 'Draaiconnector',
    description: 'Koppelstuk om twee zuurstofslangen aan elkaar te maken. Draait mee, zodat de slang niet in de knoop raakt.',
    deviceIds: [DEVICE_CONCENTRATOR],
    maxQuantity: 4,
    unit: 'stuk',
    image: { src: 'img/webshop/connector.jpg', alt: 'Draaiconnector voor zuurstofslangen', fallbackSrc: 'img/apparatuur/connector.svg' },
  },
  {
    id: 'acc-masker',
    name: 'Zuurstofmasker',
    description: 'Intersurgical masker over neus en mond voor volwassenen. Alleen als uw arts dit heeft voorgeschreven.',
    deviceIds: [DEVICE_CONCENTRATOR],
    maxQuantity: 2,
    unit: 'stuk',
    image: { src: 'img/webshop/masker.jpg', alt: 'Zuurstofmasker voor volwassenen', fallbackSrc: 'img/apparatuur/zuurstofmasker.svg' },
  },
  {
    id: 'acc-inlaatfilter',
    name: 'Inlaatfilter',
    description: 'Filter dat stof uit de aangezogen lucht houdt. Vervang het als het vuil is of als wij dat aangeven.',
    deviceIds: [DEVICE_CONCENTRATOR],
    maxQuantity: 2,
    unit: 'stuk',
    image: { src: 'img/webshop/inlaatfilter.jpg', alt: 'Inlaatfilter voor de DeVilbiss-concentrator' },
  },
  {
    id: 'acc-groffilter',
    name: 'Groffilter',
    description: 'Zwart sponsje aan de buitenkant van het apparaat. U kunt het uitspoelen; bestel een nieuw als het kapot is.',
    deviceIds: [DEVICE_CONCENTRATOR],
    maxQuantity: 2,
    unit: 'stuk',
    image: { src: 'img/webshop/groffilter.jpg', alt: 'Zwart groffilter van schuimrubber' },
  },
  {
    id: 'acc-draagtas',
    name: 'Draagtas',
    description: 'Schoudertas voor de Inogen Rove 6, ter vervanging van een versleten tas.',
    deviceIds: [DEVICE_PORTABLE],
    maxQuantity: 1,
    unit: 'stuk',
    image: { src: 'img/webshop/draagtas.jpg', alt: 'Zwarte draagtas voor de Inogen Rove 6', fallbackSrc: 'img/apparatuur/draagtas.svg' },
  },
  {
    id: 'acc-rugzak',
    name: 'Rugzak',
    description: 'Rugzak voor de Inogen Rove 6, zodat u beide handen vrij hebt.',
    deviceIds: [DEVICE_PORTABLE],
    maxQuantity: 1,
    unit: 'stuk',
    image: { src: 'img/webshop/rugzak.jpg', alt: 'Rugzak met de Inogen Rove 6 erin' },
  },
];
