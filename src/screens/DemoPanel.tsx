import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { useData } from '../data/DataContext';

/** Hulpmiddelen voor demonstraties. Alleen zichtbaar bij de demo-datalaag. */
export function DemoPanel() {
  const { demo, refresh } = useData();
  const [settings, setSettings] = useState(() => demo?.getSettings());
  const [message, setMessage] = useState<string | null>(null);
  if (!demo || !settings) return null;

  const update = (patch: Parameters<typeof demo.setSettings>[0]) => {
    demo.setSettings(patch);
    setSettings(demo.getSettings());
    refresh();
  };

  return (
    <details className="card demo-panel">
      <summary>Demo-instellingen (alleen voor de demonstratie)</summary>
      <div className="stack-sm">
        <p className="subtle">
          Deze knoppen bestaan alleen in de demo-omgeving. Hiermee laat u zien hoe de app reageert op verwerking door
          Westfalen, op lege gegevens en op storingen.
        </p>
        <Link to="/pitch" className="btn btn-primary">
          <Icon name="speaker" />
          Pitch-demo afspelen
        </Link>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            const n = demo.processPendingChanges();
            setMessage(n ? `${n} openstaande wijziging(en) en aanvraag(en) bijgewerkt.` : 'Er stond niets open.');
            refresh();
          }}
        >
          Verwerk openstaande wijzigingen (backoffice)
        </button>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={settings.simulateError}
            onChange={(e) => update({ simulateError: e.target.checked })}
          />
          <span>Simuleer een verbindingsstoring</span>
        </label>
        <div className="button-row">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              demo.reset('leeg');
              setMessage('Lege situatie geladen: geen afspraken, apparaten of aanvragen.');
              refresh();
            }}
          >
            Toon lege situatie
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              demo.reset('een_apparaat');
              setMessage('Situatie met één apparaat geladen.');
              refresh();
            }}
          >
            Toon patiënt met één apparaat
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              demo.reset('standaard');
              setMessage('Demo teruggezet naar de beginsituatie.');
              refresh();
            }}
          >
            Demo opnieuw beginnen
          </button>
        </div>
        {message && (
          <p role="status" className="subtle">
            {message}
          </p>
        )}
        <p className="subtle">
          Huidige situatie:{' '}
          {demo.scenario === 'leeg'
            ? 'leeg'
            : demo.scenario === 'een_apparaat'
              ? 'één apparaat'
              : 'standaard demopatiënt'}
        </p>
      </div>
    </details>
  );
}
