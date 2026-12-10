import type {
  Accessory,
  AccessoryRequest,
  Appointment,
  ChangeRequest,
  ContactQuestion,
  Device,
  MeterReading,
  NewAccessoryRequest,
  NewChangeRequest,
  NewContactQuestion,
  NewMeterReading,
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
}

export interface PatientService {
  getPatient(): Promise<Patient>;
  listChangeRequests(): Promise<ChangeRequest[]>;
  submitChangeRequest(input: NewChangeRequest): Promise<ChangeRequest>;
}

export interface DataService {
  appointments: AppointmentService;
  devices: DeviceService;
  orders: OrderService;
  contact: ContactService;
  patient: PatientService;
}
