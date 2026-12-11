import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { demoSession } from '../components/Session';
import { useViewMode, ViewSwitch } from '../components/Layout';

/**
 * Inlogpagina voor de demo, in de opmaak van de Westfalen-portalen (tekst links, beeld rechts).
 * Bewust zonder velden voor e-mailadres of wachtwoord: dit is een openbare demo met fictieve gegevens.
 */
export function LoginScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const [showAccountInfo, setShowAccountInfo] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useViewMode();
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  if (demoSession.isActive() && !playing) return <Navigate to="/" replace />;

  function enterApp() {
    navigate(from === '/inloggen' ? '/' : from, { replace: true });
  }

  function login() {
    demoSession.start();
    // Korte welkomstvideo, behalve voor wie minder beweging wil
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) enterApp();
    else setPlaying(true);
  }

  if (playing) return <IntroVideo onDone={enterApp} />;

  const page = (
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
                Dit is een <strong>demonstratie</strong>. U logt in als de fictieve patiënt Johanna de Vries-Bakker. Vul
                hier nooit uw echte gegevens in.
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

  return (
    <div className={`device-stage view-${view} login-stage`}>
      <ViewSwitch view={view} setView={setView} />
      {view === 'app' ? <div className="app login-frame">{page}</div> : page}
    </div>
  );
}

/** Welkomstvideo na het inloggen. Gaat na afloop vanzelf door; overslaan kan altijd. */
function IntroVideo({ onDone }: { onDone: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDone();
  };

  useEffect(() => {
    const v = video.current;
    // Afspelen geblokkeerd of video laadt niet: gewoon door naar de app
    v?.play().catch(finish);
    // Vangnet als de video blijft hangen
    const t = window.setTimeout(finish, 12000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const base = import.meta.env.BASE_URL;
  return (
    <div className="intro-video" role="dialog" aria-label="Welkom bij Mijn zuurstofzorg">
      <div className="intro-phone">
        <video
          ref={video}
          className="intro-main"
          src={`${base}video/inloggen.mp4`}
          poster={`${base}video/inloggen-poster.jpg`}
          muted
          playsInline
          autoPlay
          preload="auto"
          onEnded={finish}
          onError={finish}
          aria-hidden="true"
        />
        <p className="sr-only" role="status">
          U bent ingelogd. De app opent zo.
        </p>
        <div className="intro-loading" aria-hidden="true">
          Loading
          <span className="intro-dots">
            <span>.</span>
            <span>.</span>
            <span>.</span>
          </span>
        </div>
        <button type="button" className="intro-skip" onClick={finish}>
          Overslaan
          <Icon name="arrow-right" size={22} />
        </button>
      </div>
    </div>
  );
}
