/**
 * Configuratie. Waarden komen uit omgevingsvariabelen (zie .env.example),
 * met een fictieve standaardwaarde voor de demo.
 */
export const config = {
  contactPhoneDisplay: import.meta.env.VITE_CONTACT_PHONE_DISPLAY ?? '0800 123 45 67',
  contactPhoneTel: import.meta.env.VITE_CONTACT_PHONE_TEL ?? '+31800123456',
  contactHours:
    import.meta.env.VITE_CONTACT_HOURS ??
    'Maandag t/m vrijdag van 8.00 tot 17.00 uur. Bij spoed dag en nacht bereikbaar.',
  /** Welke datalaag wordt gebruikt. Voor nu alleen 'demo'. */
  dataSource: (import.meta.env.VITE_DATA_SOURCE ?? 'demo') as 'demo',
};
