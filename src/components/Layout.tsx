import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useData } from '../data/DataContext';
import { Icon, type IconName } from './Icon';

const navItems: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/', label: 'Start', icon: 'home', end: true },
  { to: '/afspraken', label: 'Afspraken', icon: 'calendar' },
  { to: '/apparatuur', label: 'Mijn apparatuur', icon: 'device' },
  { to: '/profiel', label: 'Profiel', icon: 'user' },
];

export function Layout() {
  const { pathname } = useLocation();
  const { demo } = useData();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="app">
      <a href="#main" className="skip-link">
        Direct naar de inhoud
      </a>
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            W
          </span>
          <span>
            <span className="brand-name">Westfalen Medical</span>
            <span className="brand-sub">Mijn zuurstofzorg</span>
          </span>
        </div>
        {demo && <span className="demo-flag">Demo · fictieve gegevens</span>}
      </header>

      <nav className="main-nav" aria-label="Hoofdmenu">
        <ul>
          {navItems.map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} end={item.end} className={({ isActive }) => (isActive ? 'active' : undefined)}>
                <Icon name={item.icon} size={28} />
                <span>{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <main id="main" className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
