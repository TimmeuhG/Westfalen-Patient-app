import { useEffect, useState } from 'react';
import { Icon } from './Icon';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

/** Uitleg en knop om de app op het beginscherm van de telefoon te zetten. */
export function InstallHint() {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const standalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (standalone) return null;

  return (
    <section className="card stack-sm install-card" aria-labelledby="install-heading">
      <h2 id="install-heading" className="h3">
        Zet de app op uw beginscherm
      </h2>
      <p>Dan opent u Mijn zuurstofzorg met één tik, net als een gewone app.</p>
      {prompt ? (
        <button type="button" className="btn btn-primary" onClick={() => prompt.prompt()}>
          <Icon name="plus" />
          App installeren
        </button>
      ) : ios ? (
        <ol className="steps">
          <li>Tik onderin op de knop Delen (vierkantje met pijl omhoog).</li>
          <li>Kies ‘Zet op beginscherm’.</li>
          <li>Tik op ‘Voeg toe’.</li>
        </ol>
      ) : (
        <ol className="steps">
          <li>Open het menu van uw browser (drie puntjes).</li>
          <li>Kies ‘App installeren’ of ‘Toevoegen aan startscherm’.</li>
        </ol>
      )}
    </section>
  );
}
