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
  /** Rekeningnummer voor vergoedingen, bijv. 'NL13 TEST 0123 4567 89' */
  iban: string;
  /** Alleen de laatste 4 cijfers van het BSN; het volledige BSN komt nooit naar de app */
  bsnLast4: string;
}

/** Leveringen en bezoeken van een servicemedewerker (monteur). */
export type AppointmentType = 'zuurstoflevering' | 'eerste_controle' | 'jaarcontrole' | 'onderhoud';

export type AppointmentCategory = 'levering' | 'monteursbezoek';

export type AppointmentStatus = 'gepland' | 'gewijzigd' | 'onderweg' | 'afgerond' | 'geannuleerd';

export interface TimeSlot {
  from: string; // 'HH:mm'
  to: string; // 'HH:mm'
}

/**
 * Planning uit het planningssysteem. Van grof naar fijn:
 * - alleen expectedMonth bekend → 'Verwacht in december · de datum volgt'
 * - date bekend, timeSlot niet → 'het tijdvak volgt'
 * - date + timeSlot → 'verwacht tussen 10.00 en 12.00 uur' (tijdvak = indicatieve aankomsttijd)
 */
export interface Appointment {
  id: string;
  type: AppointmentType;
  date: string | null; // 'YYYY-MM-DD', null als de datum nog niet vastligt
  expectedMonth: string | null; // 'YYYY-MM', verwachte periode als de datum nog niet vastligt
  timeSlot: TimeSlot | null; // null = tijdvak nog niet bekend
  status: AppointmentStatus;
  completedAt: string | null; // ISO tijdstip, alleen bij 'afgerond'
  description?: string;
  deviceId?: string;
  visitAddress: Address | null;
  /** Vorige planning als de afspraak is verplaatst (status 'gewijzigd') */
  previous?: { date: string | null; timeSlot: TimeSlot | null } | null;
  cancellationNote?: string | null;
  /** Reactie van de patiënt na een afgerond bezoek */
  feedback?: VisitFeedback | null;
}

export type VisitRating = 'goed' | 'gaat_wel' | 'niet_goed';

export interface VisitFeedback {
  rating: VisitRating;
  comment: string;
  submittedAt: string;
}

export interface NewVisitFeedback {
  rating: VisitRating;
  comment: string;
}

export function appointmentCategory(type: AppointmentType): AppointmentCategory {
  return type === 'zuurstoflevering' ? 'levering' : 'monteursbezoek';
}

/** Afbeelding: pad relatief aan de app (public/) of een volledige URL uit een productcatalogus. */
export interface ImageRef {
  src: string;
  alt: string;
  /** Wordt getoond als src niet laadt (bijv. externe foto offline) */
  fallbackSrc?: string;
}

export interface Device {
  id: string;
  name: string;
  model: string;
  serialNumber: string;
  kind: 'stationair' | 'mobiel';
  summary?: string; // korte uitleg in eenvoudig Nederlands
  image?: ImageRef;
  nextMaintenanceDate: string | null; // 'YYYY-MM-DD' of null als onbekend
  /** Korte uitleg voor dagelijks gebruik, in eenvoudig Nederlands */
  tips?: DeviceTip[];
}

export interface DeviceTip {
  title: string;
  text: string;
}

export interface MeterReading {
  id: string;
  deviceId: string;
  hours: number; // mag decimalen bevatten (bijv. 12480,5)
  readingDate: string; // 'YYYY-MM-DD' waarop de patiënt de stand afla
  submittedAt: string; // ISO tijdstip van ontvangst
  reference: string;
  confirmedLower: boolean; // patiënt bevestigde een lagere stand dan de vorige
  /** Foto van het display (data-URL, verkleind), zodat de backoffice de stand kan controleren */
  photo?: string | null;
}

export interface Accessory {
  id: string;
  name: string;
  description: string;
  deviceIds: string[]; // apparaten waar dit accessoire bij past
  maxQuantity: number;
  unit: string; // bv. 'stuk', 'set'
  image?: ImageRef;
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

/** Urgentie volgens de slimme triage: normaal (kan wachten), spoed (bel ons), acuut (bel 112). */
export type Urgency = 'normaal' | 'spoed' | 'acuut';

export interface ContactQuestion {
  id: string;
  reference: string;
  subject: ContactSubject;
  message: string;
  createdAt: string;
  status: 'ontvangen' | 'beantwoord';
  photo?: string | null;
  /** Urgentie volgens de triage, zodat de backoffice dringende vragen eerst oppakt */
  urgency?: Urgency;
  /** Het onderwerp is door de assistent gekozen (en niet aangepast door de patiënt) */
  subjectSuggested?: boolean;
}

export type DayPart = 'ochtend' | 'middag';

export interface CallbackRequest {
  id: string;
  reference: string;
  phone: string;
  dayPart: DayPart;
  createdAt: string;
  status: 'ontvangen' | 'gebeld';
}

export interface NewCallbackRequest {
  phone: string;
  dayPart: DayPart;
}

export type ChangeField = 'address' | 'phone' | 'email' | 'iban';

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

/* ---------- Overlijden melden (door een naaste) ---------- */

export type Relation = 'partner' | 'kind' | 'familie' | 'zorgverlener' | 'anders';

/** Gegevens van het geüploade document. De demo bewaart alleen de kenmerken, niet het bestand zelf. */
export interface UploadedDocument {
  name: string;
  type: string;
  size: number; // bytes
}

export type DeathReportStatus = 'ontvangen' | 'in_behandeling' | 'afgehandeld';

export interface DeathReport {
  id: string;
  reference: string;
  dateOfDeath: string; // 'YYYY-MM-DD'
  reporterName: string;
  relation: Relation;
  reporterPhone: string;
  reporterEmail: string;
  certificate: UploadedDocument;
  /** Naaste wil gebeld worden om het ophalen van de apparatuur af te spreken */
  callAboutPickup: boolean;
  note: string;
  status: DeathReportStatus;
  createdAt: string;
}

export type NewDeathReport = Omit<DeathReport, 'id' | 'reference' | 'status' | 'createdAt'>;

/* ---------- Invoer voor schrijfacties ---------- */

export interface NewMeterReading {
  deviceId: string;
  hours: number;
  readingDate: string;
  confirmedLower: boolean;
  /** Unieke sleutel per inzending: dezelfde sleutel twee keer = één registratie (voorkomt dubbel versturen) */
  idempotencyKey: string;
  photo?: string | null;
}

export interface NewAccessoryRequest {
  deviceId: string;
  items: { accessoryId: string; quantity: number }[];
}

export interface NewContactQuestion {
  subject: ContactSubject;
  message: string;
  photo?: string | null;
  urgency?: Urgency;
  subjectSuggested?: boolean;
}

export type NewChangeRequest =
  | { field: 'address'; address: Address }
  | { field: 'phone'; value: string }
  | { field: 'email'; value: string }
  | { field: 'iban'; value: string };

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
