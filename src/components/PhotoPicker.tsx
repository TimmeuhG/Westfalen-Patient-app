import { useRef, useState } from 'react';
import { Icon } from './Icon';

/** Verkleint een foto tot max. 1024px (JPEG), zodat hij klein genoeg is om te versturen en te bewaren. */
async function shrink(file: File, max = 1024): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.7);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Foto maken of kiezen. Op een telefoon opent de knop direct de camera.
 * Niet verplicht: de patiënt kan altijd zonder foto verder.
 */
export function PhotoPicker({
  id,
  label,
  hint,
  value,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  value: string | null;
  onChange: (photo: string | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('Kies een foto. Dit bestand is geen foto.');
      return;
    }
    setBusy(true);
    try {
      onChange(await shrink(file));
    } catch {
      setError('Deze foto kon niet worden geopend. Probeer het nog een keer.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div className="field photo-field">
      <label htmlFor={id}>
        {label} <span className="optional">(niet verplicht)</span>
      </label>
      <p className="field-hint" id={`${id}-hint`}>
        {hint}
      </p>
      <input
        ref={input}
        id={id}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-describedby={`${id}-hint`}
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      {value ? (
        <div className="photo-preview">
          <img src={value} alt="Uw foto" />
          <div className="button-row">
            <button type="button" className="btn btn-secondary" onClick={() => input.current?.click()}>
              <Icon name="camera" />
              Andere foto
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => onChange(null)}>
              <Icon name="x" />
              Foto verwijderen
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="btn btn-secondary btn-block photo-button"
          onClick={() => input.current?.click()}
          disabled={busy}
        >
          <Icon name="camera" size={28} />
          {busy ? 'Foto wordt klaargezet…' : 'Foto maken of kiezen'}
        </button>
      )}
      {error && (
        <p className="field-error" role="alert">
          <Icon name="alert" size={20} />
          {error}
        </p>
      )}
    </div>
  );
}
