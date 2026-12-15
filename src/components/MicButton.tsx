import { useSpeechInput } from '../assistant/speech';
import { Icon } from './Icon';

/**
 * Microfoonknop: de patiënt kan inspreken in plaats van typen.
 * Wordt niet getoond als de browser geen spraakherkenning heeft.
 */
export function MicButton({
  onText,
  label = 'Inspreken',
  className = 'btn btn-secondary',
}: {
  onText: (text: string, final: boolean) => void;
  label?: string;
  className?: string;
}) {
  const mic = useSpeechInput(onText);
  if (!mic.supported) return null;
  return (
    <>
      <button
        type="button"
        className={`${className} mic-btn${mic.listening ? ' is-listening' : ''}`}
        aria-pressed={mic.listening}
        onClick={mic.listening ? mic.stop : mic.start}
      >
        <Icon name={mic.listening ? 'stop' : 'mic'} />
        {mic.listening ? 'Stoppen' : label}
      </button>
      {mic.listening && (
        <span className="mic-status" role="status">
          Ik luister… praat maar.
        </span>
      )}
      {mic.error && (
        <span className="field-error" role="alert">
          {mic.error}
        </span>
      )}
    </>
  );
}
