import { useEffect, useRef, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { config } from '../config';
import { Icon, type IconName } from './Icon';

export function PageHeader({ title, intro, back }: { title: string; intro?: ReactNode; back?: string }) {
  const navigate = useNavigate();
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, [title]);
  return (
    <div className="page-header">
      {back && (
        <button type="button" className="back-link" onClick={() => navigate(back)}>
          <Icon name="chevron-left" />
          Terug
        </button>
      )}
      <h1 ref={ref} tabIndex={-1}>
        {title}
      </h1>
      {intro && <p className="intro">{intro}</p>}
    </div>
  );
}

export function Loading({ label = 'Gegevens worden geladen…' }: { label?: string }) {
  return (
    <div className="loading" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      {label}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="notice notice-error" role="alert">
      <Icon name="alert" size={28} />
      <div>
        <p className="notice-title">Het lukt nu niet om uw gegevens te tonen</p>
        <p>{message}</p>
        <div className="button-row">
          {onRetry && (
            <button type="button" className="btn btn-secondary" onClick={onRetry}>
              <Icon name="refresh" />
              Opnieuw proberen
            </button>
          )}
          <a className="btn btn-secondary" href={`tel:${config.contactPhoneTel}`}>
            <Icon name="phone" />
            Bel {config.contactPhoneDisplay}
          </a>
        </div>
      </div>
    </div>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="notice notice-error" role="alert">
      <Icon name="alert" size={28} />
      <p>{message}</p>
    </div>
  );
}

export function EmptyState({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="empty-state">
      <Icon name={icon} size={40} />
      <p className="empty-title">{title}</p>
      {children && <div className="empty-body">{children}</div>}
    </div>
  );
}

export function Success({ title, children }: { title: string; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <div className="notice notice-success" role="status" tabIndex={-1} ref={ref}>
      <Icon name="check" size={32} />
      <div>
        <p className="notice-title">{title}</p>
        {children}
      </div>
    </div>
  );
}

export function InfoNote({ children }: { children: ReactNode }) {
  return (
    <div className="notice notice-info">
      <Icon name="info" size={28} />
      <div>{children}</div>
    </div>
  );
}

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function ActionTile({ to, icon, label, hint }: { to: string; icon: IconName; label: string; hint?: string }) {
  return (
    <Link to={to} className="action-tile">
      <span className="action-icon">
        <Icon name={icon} size={30} />
      </span>
      <span className="action-text">
        <span className="action-label">{label}</span>
        {hint && <span className="action-hint">{hint}</span>}
      </span>
      <Icon name="chevron-right" className="action-chevron" />
    </Link>
  );
}

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div className={`field${error ? ' field-invalid' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          <Icon name="alert" size={20} />
          {error}
        </p>
      )}
    </div>
  );
}

/** aria-describedby voor een invoerveld met hint/fout */
export function describedBy(id: string, hint?: boolean, error?: string | null) {
  return [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') || undefined;
}
