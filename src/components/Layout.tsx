import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useData } from '../data/DataContext';
import { Icon, type IconName } from './Icon';
import { TextSizeButton } from './TextSize';
import { TopBarProvider, useTopBarState } from './TopBar';

const HorseGame = lazy(() => import('../game/HorseGame'));

/** Spelweergave voor de demo: het paard springt over hekjes. */
export function GameStage({ view, setView }: { view: ViewMode; setView: (v: ViewMode) => void }) {
  return (
    <div className="device-stage view-game">
      <ViewSwitch view={view} setView={setView} />
      <Suspense fallback={<p className="game-loading">Spel laden…</p>}>
        <HorseGame />
      </Suspense>
    </div>
  );
}

const navItems: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/', label: 'Start', icon: 'home', end: true },
  { to: '/afspraken', label: 'Afspraken', icon: 'calendar' },
  { to: '/apparatuur', label: 'Apparatuur', icon: 'device' },
  { to: '/profiel', label: 'Profiel', icon: 'user' },
];

export type ViewMode = 'app' | 'portaal' | 'game';
const VIEW_KEY = 'westfalen-view-mode';

/** Weergave op grote schermen: app in telefoonframe of volledig portaal. Keuze wordt onthouden. */
export function useViewMode(): [ViewMode, (v: ViewMode) => void] {
  const [view, setView] = useState<ViewMode>(() => {
    const v = localStorage.getItem(VIEW_KEY);
    return v === 'portaal' || v === 'game' ? v : 'app';
  });
  return [
    view,
    (v) => {
      localStorage.setItem(VIEW_KEY, v);
      setView(v);
    },
  ];
}

/** Knop rechtsboven op grote schermen: app in telefoonframe, portaal of het paardenspel. Ook op de inlogpagina. */
export function ViewSwitch({ view, setView }: { view: ViewMode; setView: (v: ViewMode) => void }) {
  return (
    <div className="view-switch" role="group" aria-label="Weergave voor de demo">
      <button type="button" aria-pressed={view === 'app'} onClick={() => setView('app')}>
        <Icon name="device" size={22} />
        App
      </button>
      <button type="button" aria-pressed={view === 'portaal'} onClick={() => setView('portaal')}>
        <Icon name="list" size={22} />
        Portaal
      </button>
      <button type="button" aria-pressed={view === 'game'} onClick={() => setView('game')}>
        <Icon name="game" size={22} />
        Game
      </button>
    </div>
  );
}

export function Layout() {
  return (
    <TopBarProvider>
      <AppShell />
    </TopBarProvider>
  );
}

/**
 * App-schil: vaste bovenbalk, eigen scrollgebied en vaste tabbalk, zoals een app op de telefoon.
 * Op grote schermen staat de app in een telefoonframe.
 */
function AppShell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { demo } = useData();
  const { title, back } = useTopBarState();
  const mainRef = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [view, setView] = useViewMode();

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
    setScrolled(false);
  }, [pathname]);

  if (view === 'game') return <GameStage view={view} setView={setView} />;

  return (
    <div className={`device-stage view-${view}`}>
      <ViewSwitch view={view} setView={setView} />
      <div className="app">
        <a href="#main" className="skip-link">
          Direct naar de inhoud
        </a>
        <header className={`app-bar${scrolled ? ' is-scrolled' : ''}`}>
          {back ? (
            <>
              <button type="button" className="app-bar-back" onClick={() => navigate(back)}>
                <Icon name="chevron-left" size={28} />
                Terug
              </button>
              <span className="app-bar-title" aria-hidden="true">
                {title}
              </span>
              <TextSizeButton />
            </>
          ) : (
            <>
              <div className="brand">
                <span className="brand-mark" aria-hidden="true">
                  W
                </span>
                <span className="brand-name">{scrolled && title ? title : 'Westfalen Medical'}</span>
              </div>
              <span className="app-bar-actions">
                {demo && <span className="demo-flag">Demo</span>}
                <TextSizeButton />
              </span>
            </>
          )}
        </header>

        <main
          id="main"
          ref={mainRef}
          className="app-main"
          onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 56)}
        >
          <div className="screen" key={pathname}>
            <Outlet />
          </div>
        </main>

        <nav className="tab-bar" aria-label="Hoofdmenu">
          <ul>
            {navItems.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.end} className={({ isActive }) => (isActive ? 'active' : undefined)}>
                  <span className="tab-icon">
                    <Icon name={item.icon} size={26} />
                  </span>
                  <span className="tab-label">{item.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <aside className="stage-note" aria-hidden="true">
        <p className="stage-title">Westfalen Medical · Mijn zuurstofzorg</p>
        <p>Demo van de patiëntenapp met fictieve gegevens.</p>
        <p>Open deze pagina op uw telefoon en kies ‘Zet op beginscherm’ om de app te installeren.</p>
      </aside>
    </div>
  );
}
