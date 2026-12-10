import { Component, type ReactNode } from 'react';
import { config } from '../config';

/** Vangt onverwachte fouten op, zodat de patiënt nooit een leeg scherm ziet. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="app-main">
        <div className="notice notice-error" role="alert">
          <div>
            <p className="notice-title">Er ging iets mis</p>
            <p>Vernieuw de pagina en probeer het opnieuw. Lukt het niet? Bel ons op {config.contactPhoneDisplay}.</p>
            <div className="button-row">
              <button type="button" className="btn btn-secondary" onClick={() => window.location.reload()}>
                Pagina vernieuwen
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
