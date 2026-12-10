import { useEffect, useState } from 'react';

/** Tekstgrootte, zoals de A-knoppen op westfalenmedical.nl. Wordt onthouden op dit apparaat. */
const SIZES = [
  { id: 'normaal', label: 'normaal' },
  { id: 'groot', label: 'groot' },
  { id: 'extra', label: 'extra groot' },
] as const;
type SizeId = (typeof SIZES)[number]['id'];
const KEY = 'westfalen-tekstgrootte';

function apply(id: SizeId) {
  document.documentElement.dataset.text = id;
}

export function initTextSize() {
  const saved = localStorage.getItem(KEY) as SizeId | null;
  apply(SIZES.some((s) => s.id === saved) ? saved! : 'normaal');
}

export function TextSizeButton() {
  const [size, setSize] = useState<SizeId>(() => (document.documentElement.dataset.text as SizeId) || 'normaal');
  useEffect(() => apply(size), [size]);
  const i = SIZES.findIndex((s) => s.id === size);
  const next = SIZES[(i + 1) % SIZES.length];
  return (
    <button
      type="button"
      className="text-size-btn"
      aria-label={`Tekstgrootte ${SIZES[i].label}. Tik voor ${next.label}.`}
      onClick={() => {
        localStorage.setItem(KEY, next.id);
        setSize(next.id);
      }}
    >
      <span aria-hidden="true" className="text-size-glyph">
        A<span>A</span>
      </span>
      <span className="text-size-dots" aria-hidden="true">
        {SIZES.map((s, n) => (
          <i key={s.id} className={n <= i ? 'on' : undefined} />
        ))}
      </span>
    </button>
  );
}
