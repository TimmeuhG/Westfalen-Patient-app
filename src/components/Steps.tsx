/** Stappenbalk: laat zien waar de patiënt is in een taak van meerdere stappen. */
export function Steps({ current, labels }: { current: number; labels: string[] }) {
  return (
    <div className="steps-bar">
      <p className="steps-text">
        Stap {current} van {labels.length}: <strong>{labels[current - 1]}</strong>
      </p>
      <ol className="steps-track" aria-hidden="true">
        {labels.map((l, n) => (
          <li key={l} className={n + 1 < current ? 'done' : n + 1 === current ? 'current' : undefined}>
            <span>{l}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
