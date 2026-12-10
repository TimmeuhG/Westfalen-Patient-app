import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

/**
 * Demo-sessie. Er worden GEEN inloggegevens gevraagd, verstuurd of opgeslagen:
 * de demo kent alleen "ingelogd als de fictieve demopatiënt".
 * Een echte koppeling (bijv. Mijn Westfalen of DigiD) vervangt dit later.
 */
const SESSION_KEY = 'westfalen-demo-sessie';

export const demoSession = {
  isActive: () => localStorage.getItem(SESSION_KEY) === '1',
  start: () => localStorage.setItem(SESSION_KEY, '1'),
  end: () => localStorage.removeItem(SESSION_KEY),
};

export function RequireLogin({ children }: { children: ReactNode }) {
  const location = useLocation();
  if (!demoSession.isActive()) return <Navigate to="/inloggen" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}
