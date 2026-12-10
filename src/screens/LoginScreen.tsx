import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { demoSession } from '../components/Session';

/**
 * Inlogpagina voor de demo, in de opmaak van de Westfalen-portalen (tekst links, beeld rechts).
 * Bewust zonder velden voor e-mailadres of wachtwoord: dit is een openbare demo met fictieve gegevens.
 */
export function LoginScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const [showAccountInfo, setShowAccountInfo] = useState(false);
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  if (demoSession.isActive()) return <Navigate to="/" replace />;

  function login() {
    demoSession.start();
    navigate(from === '/inloggen' ? '/' : from, { replace: true });
  }

  return (
    <div className="login-page">
      <header className="login-header">
        <span className="brand-mark" aria-hidden="true">
          W
        </span>
        <span className="login-brand">
          <strong>Westfalen</strong>
          <span>Medical</span>
        </span>
        <span className="login-demo-flag">Demo · fictieve gegevens</span>
      </header>

      <div className="login-split">
        <main className="login-main" id="main">
          <div className="login-box">
            <h1 className="login-title">Welkom bij Mijn zuurstofzorg</h1>
            <p className="login-sub">Inloggen</p>

            <div className="login-demo-note" role="note">
              <Icon name="info" size={24} />
              <p>
                Dit is een <strong>demonstratie</strong>. U logt in als de fictieve patiënt Johanna de Vries-Bakker.
                Vul hier nooit uw echte gegevens in.
              </p>
            </div>

            <button type="button" className="btn btn-primary btn-block login-button" onClick={login}>
              Inloggen als demopatiënt
              <Icon name="arrow-right" />
            </button>

            <p className="login-later subtle">
              In de echte app logt u veilig in met uw eigen account. Dat koppelen wij later aan de systemen van
              Westfalen Medical.
            </p>
          </div>
        </main>

        <aside className="login-visual" aria-label="Nog geen account">
          <div className="login-visual-text">
            <h2>Heeft u nog geen account?</h2>
            <p>Maak dan binnen enkele minuten uw account aan.</p>
            <button
              type="button"
              className="btn login-outline"
              aria-expanded={showAccountInfo}
              onClick={() => setShowAccountInfo((v) => !v)}
            >
              Account aanmaken
            </button>
            {showAccountInfo && (
              <p className="login-visual-note" role="status">
                In deze demo maakt u geen account aan. Gebruik de knop "Inloggen als demopatiënt".
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
