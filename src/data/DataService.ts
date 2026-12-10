import type {
  Accessory,
  AccessoryRequest,
  Appointment,
  ChangeRequest,
  CallbackRequest,
  ContactQuestion,
  DeathReport,
  Device,
  MeterReading,
  NewAccessoryRequest,
  NewCallbackRequest,
  NewChangeRequest,
  NewDeathReport,
  NewContactQuestion,
  NewMeterReading,
  NewVisitFeedback,
  Patient,
} from './types';

/**
 * Contract tussen schermen en achterliggende systemen.
 * Opgesplitst per domein, zodat elk domein later los aan een
 * Westfalen-systeem gekoppeld kan worden (bijv. planning, asset management,
 * orderverwerking, CRM/patiëntadministratie).
 */

export interface AppointmentService {
  listAppointments(): Promise<Appointment[]>;
  getAppointment(id: string): Promise<Appointment>;
  /** Tevredenheid na een afgerond bezoek; één keer per bezoek */
  submitFeedback(id: string, input: NewVisitFeedback): Promise<Appointment>;
}

export interface DeviceService {
  listDevices(): Promise<Device[]>;
  listMeterReadings(deviceId: string): Promise<MeterReading[]>;
  submitMeterReading(input: NewMeterReading): Promise<MeterReading>;
}

export interface OrderService {
  listAccessories(deviceId: string): Promise<Accessory[]>;
  listAccessoryRequests(): Promise<AccessoryRequest[]>;
  submitAccessoryRequest(input: NewAccessoryRequest): Promise<AccessoryRequest>;
}

export interface ContactService {
  listQuestions(): Promise<ContactQuestion[]>;
  submitQuestion(input: NewContactQuestion): Promise<ContactQuestion>;
  listCallbacks(): Promise<CallbackRequest[]>;
  requestCallback(input: NewCallbackRequest): Promise<CallbackRequest>;
}

export interface PatientService {
  getPatient(): Promise<Patient>;
  listChangeRequests(): Promise<ChangeRequest[]>;
  submitChangeRequest(input: NewChangeRequest): Promise<ChangeRequest>;
  /** Overlijden van de patiënt melden, door een naaste, met overlijdensakte */
  listDeathReports(): Promise<DeathReport[]>;
  submitDeathReport(input: NewDeathReport): Promise<DeathReport>;
}

export interface DataService {
  appointments: AppointmentService;
  devices: DeviceService;
  orders: OrderService;
  contact: ContactService;
  patient: PatientService;
}
