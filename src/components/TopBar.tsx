import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';

/** Schermen melden hun titel en terug-bestemming aan de vaste bovenbalk van de app. */
export interface TopBarState {
  title?: string;
  back?: string;
}

const TopBarContext = createContext<{ state: TopBarState; set: (s: TopBarState) => void } | null>(null);

export function TopBarProvider({ children }: { children: ReactNode }) {
  const [state, set] = useState<TopBarState>({});
  return <TopBarContext.Provider value={{ state, set }}>{children}</TopBarContext.Provider>;
}

export function useTopBarState() {
  return useContext(TopBarContext)?.state ?? {};
}

export function useTopBar(title?: string, back?: string) {
  const ctx = useContext(TopBarContext);
  const set = ctx?.set;
  useLayoutEffect(() => {
    set?.({ title, back });
    return () => set?.({});
  }, [set, title, back]);
}
