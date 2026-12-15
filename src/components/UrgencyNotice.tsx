import type { Urgency } from '../data/types';
import { Icon } from './Icon';
import { CallButton } from './ui';

/** Waarschuwing als de triage een dringende of acute klacht herkent. Toont niets bij 'normaal'. */
export function UrgencyNotice({ urgency, reason }: { urgency: Urgency; reason?: string | null }) {
  if (urgency === 'acuut')
    return (
      <div className="notice notice-emergency" role="alert">
        <Icon name="alert" size={32} />
        <div className="stack-sm">
          <p className="notice-title">Bel direct 112</p>
          <p>{reason ?? 'Dit klinkt als een noodsituatie. Wacht niet, maar bel direct 112.'}</p>
          <a href="tel:112" className="btn btn-emergency btn-block">
            <Icon name="phone" size={28} />
            Bel 112
          </a>
        </div>
      </div>
    );
  if (urgency === 'spoed')
    return (
      <div className="notice notice-urgent" role="alert">
        <Icon name="clock" size={30} />
        <div className="stack-sm">
          <p className="notice-title">Dit kan beter niet wachten</p>
          <p>{reason ?? 'Bel ons. Wij zijn dag en nacht bereikbaar.'}</p>
          <CallButton block />
        </div>
      </div>
    );
  return null;
}
