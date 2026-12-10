import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { DataService } from './DataService';
import { DemoDataService } from './demo/DemoDataService';
import { DataError } from './types';

interface DataContextValue {
  service: DataService;
  /** Alleen aanwezig in de demo-omgeving */
  demo: DemoDataService | null;
  /** Verhoog om alle schermen hun data opnieuw te laten ophalen */
  version: number;
  refresh: () => void;
}

const DataContext = createContext<DataContextValue | null>(null);

export function createDataService(): { service: DataService; demo: DemoDataService | null } {
  // Hier komt later de keuze voor een echte koppeling (bijv. VITE_DATA_SOURCE=westfalen).
  const demo = new DemoDataService();
  return { service: demo, demo };
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [{ service, demo }] = useState(createDataService);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  return <DataContext.Provider value={{ service, demo, version, refresh }}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData buiten DataProvider');
  return ctx;
}

export interface AsyncState<T> {
  data: T | undefined;
  error: string | null;
  loading: boolean;
  reload: () => void;
}

/** Haalt data op via de service en houdt laad- en foutstatus bij. */
export function useAsync<T>(fn: (s: DataService) => Promise<T>, deps: unknown[] = []): AsyncState<T> {
  const { service, version } = useData();
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const hasData = useRef(false);

  useEffect(() => {
    let active = true;
    // Bij herladen blijven bestaande gegevens staan; alleen de eerste keer tonen we 'laden'.
    if (!hasData.current) {
      setLoading(true);
      setError(null);
    }
    fnRef
      .current(service)
      .then((d) => {
        if (!active) return;
        hasData.current = true;
        setData(d);
        setError(null);
      })
      .catch((e) => {
        if (!active) return;
        hasData.current = false;
        setData(undefined);
        setError(errorMessage(e));
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [service, version, tick, ...deps]);

  return { data, error, loading, reload: () => setTick((t) => t + 1) };
}

export function errorMessage(e: unknown): string {
  if (e instanceof DataError) return e.message;
  return 'Er ging iets mis. Probeer het later opnieuw of bel ons.';
}
