/**
 * Domeinmodel van de patiëntenapp.
 * Deze types vormen het contract tussen de schermen en de datalaag.
 * Een toekomstige koppeling met Westfalen-systemen levert data in deze vorm aan.
 * Datums zijn ISO-8601 strings (datum: 'YYYY-MM-DD', tijdstip: volledige ISO-string).
 */

export interface Address {
  street: string; // straat + huisnummer
  postalCode: string;
  city: string;
}

export interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  address: Address;
  phone: string;
  email: string;
}

export type AppointmentType = 'zuurstoflevering' | 'onderhoudsbezoek' | 'servicebezoek';

export type AppointmentStatus = 'gepland' | 'onderweg' | 'afgerond' | 'geannuleerd';

export interface TimeSlot {
  from: string; // 'HH:mm'
  to: string; // 'HH:mm'
}

export interface Appointment {
  id: string;
  type: AppointmentType;
  date: string; // 'YYYY-MM-DD'
  timeSlot: TimeSlot | null; // null = tijdvak nog niet bekend
  status: AppointmentStatus;
  completedAt: string | null; // ISO tijdstip, alleen bij 'afgerond'
  description?: string;
  deviceId?: string;
}

export interface Device {
  id: string;
  name: string;
  model: string;
  serialNumber: string;
  nextMaintenanceDate: string | null; // 'YYYY-MM-DD' of null als onbekend
}

export interface MeterReading {
  id: string;
  deviceId: string;
  hours: number;
  submittedAt: string; // ISO tijdstip
  reference: string;
  confirmedLower: boolean; // patiënt bevestigde een lagere stand dan de vorige
}

export interface Accessory {
  id: string;
  name: string;
  description: string;
  deviceIds: string[]; // apparaten waar dit accessoire bij past
  maxQuantity: number;
  unit: string; // bv. 'stuk', 'set'
}

export type AccessoryRequestStatus = 'aanvraag_ontvangen' | 'in_behandeling' | 'verzonden' | 'geleverd' | 'afgewezen';

export interface AccessoryRequestItem {
  accessoryId: string;
  name: string;
  quantity: number;
}

export interface AccessoryRequest {
  id: string;
  requestNumber: string;
  deviceId: string;
  items: AccessoryRequestItem[];
  deliveryAddress: Address;
  status: AccessoryRequestStatus;
  createdAt: string;
}

export type ContactSubject = 'levering' | 'apparatuur' | 'onderhoud' | 'accessoires' | 'overig';

export interface ContactQuestion {
  id: string;
  reference: string;
  subject: ContactSubject;
  message: string;
  createdAt: string;
  status: 'ontvangen' | 'beantwoord';
}

export type ChangeField = 'address' | 'phone' | 'email';

export type ChangeRequestStatus = 'in_behandeling' | 'verwerkt';

export interface ChangeRequest {
  id: string;
  field: ChangeField;
  oldValue: string;
  newValue: string; // voor adres: geformatteerde string
  newAddress?: Address;
  status: ChangeRequestStatus;
  createdAt: string;
  processedAt: string | null;
}

/* ---------- Invoer voor schrijfacties ---------- */

export interface NewMeterReading {
  deviceId: string;
  hours: number;
  confirmedLower: boolean;
}

export interface NewAccessoryRequest {
  deviceId: string;
  items: { accessoryId: string; quantity: number }[];
}

export interface NewContactQuestion {
  subject: ContactSubject;
  message: string;
}

export type NewChangeRequest =
  | { field: 'address'; address: Address }
  | { field: 'phone'; value: string }
  | { field: 'email'; value: string };

/** Fout die de datalaag gooit; message is altijd geschikt om aan de patiënt te tonen. */
export class DataError extends Error {
  constructor(
    message: string,
    public readonly code: 'network' | 'validation' | 'not_found' | 'conflict' = 'network',
  ) {
    super(message);
    this.name = 'DataError';
  }
}
