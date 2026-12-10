import type {
  AccessoryRequestStatus,
  Address,
  AppointmentStatus,
  AppointmentType,
  ChangeField,
  ChangeRequestStatus,
  ContactSubject,
} from './types';

const dateFmt = new Intl.DateTimeFormat('nl-NL', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const shortDateFmt = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit' });
const numberFmt = new Intl.NumberFormat('nl-NL');

/** 'YYYY-MM-DD' → lokale datum zonder tijdzoneverschuiving */
export function parseDate(isoDate: string): Date {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDate(isoDate: string): string {
  return capitalize(dateFmt.format(parseDate(isoDate)));
}

export function formatShortDate(isoDate: string): string {
  return shortDateFmt.format(parseDate(isoDate));
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${shortDateFmt.format(d)} om ${timeFmt.format(d)} uur`;
}

export function formatHours(n: number): string {
  return `${numberFmt.format(n)} uur`;
}

export function formatAddress(a: Address): string {
  return `${a.street}, ${a.postalCode} ${a.city}`;
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Aantal dagen tussen vandaag en de datum (0 = vandaag, 1 = morgen) */
export function daysFromToday(isoDate: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parseDate(isoDate).getTime() - today.getTime()) / 86_400_000);
}

export function relativeDay(isoDate: string): string | null {
  const d = daysFromToday(isoDate);
  if (d === 0) return 'Vandaag';
  if (d === 1) return 'Morgen';
  if (d === 2) return 'Overmorgen';
  if (d > 2 && d < 14) return `Over ${d} dagen`;
  return null;
}

export const appointmentTypeLabel: Record<AppointmentType, string> = {
  zuurstoflevering: 'Zuurstoflevering',
  onderhoudsbezoek: 'Onderhoudsbezoek',
  servicebezoek: 'Bezoek servicemedewerker',
};

export const appointmentStatusLabel: Record<AppointmentStatus, string> = {
  gepland: 'Gepland',
  onderweg: 'Onderweg naar u',
  afgerond: 'Afgerond',
  geannuleerd: 'Geannuleerd',
};

export const accessoryStatusLabel: Record<AccessoryRequestStatus, string> = {
  aanvraag_ontvangen: 'Aanvraag ontvangen',
  in_behandeling: 'In behandeling',
  verzonden: 'Verzonden',
  geleverd: 'Geleverd',
  afgewezen: 'Niet toegekend',
};

export const contactSubjectLabel: Record<ContactSubject, string> = {
  levering: 'Levering',
  apparatuur: 'Apparatuur',
  onderhoud: 'Onderhoud',
  accessoires: 'Accessoires',
  overig: 'Iets anders',
};

export const changeFieldLabel: Record<ChangeField, string> = {
  address: 'Adres',
  phone: 'Telefoonnummer',
  email: 'E-mailadres',
};

export const changeStatusLabel: Record<ChangeRequestStatus, string> = {
  in_behandeling: 'In behandeling',
  verwerkt: 'Verwerkt',
};
