import type { ReactNode } from 'react';
import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import { motion } from 'motion/react';
import { errorMessage } from '../api/client';
import { BootLog, useTilt } from './fx';

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="no-centered" role="status">
      <BootLog label={label} />
    </div>
  );
}

export function ErrorState({ error, title = 'Something went wrong', onRetry }: { error: unknown; title?: string; onRetry?: () => void }) {
  return (
    <SectionMessage appearance="error" title={title}>
      <div className="no-stack tight">
        <span>{errorMessage(error)}</span>
        {onRetry && (
          <div>
            <Button onClick={onRetry}>Try again</Button>
          </div>
        )}
      </div>
    </SectionMessage>
  );
}

export function WarningBanner({ children }: { children: ReactNode }) {
  return <SectionMessage appearance="warning">{children}</SectionMessage>;
}

export function EmptyBlock({ children }: { children: ReactNode }) {
  return (
    <motion.div className="no-empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
      {children}
    </motion.div>
  );
}

export function Card({
  title,
  actions,
  children,
  attention,
  delay = 0,
}: {
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  attention?: boolean;
  /** Entrance stagger, in seconds. */
  delay?: number;
}) {
  const tilt = useTilt(2.2);
  return (
    <motion.section
      className={attention ? 'no-card attention' : 'no-card'}
      style={tilt.style}
      onPointerMove={tilt.onPointerMove}
      onPointerLeave={tilt.onPointerLeave}
      initial={{ opacity: 0, y: 28, scale: 0.97, filter: 'blur(8px)' }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: -16, scale: 0.97, filter: 'blur(6px)', transition: { duration: 0.25 } }}
      transition={{ type: 'spring', stiffness: 200, damping: 24, delay }}
    >
      <span className="no-card-spot" aria-hidden />
      <span className="no-card-sheen" aria-hidden />
      <div className="no-card-header">
        <h2 className="no-title">{title}</h2>
        {actions && <div className="no-row">{actions}</div>}
      </div>
      {children}
    </motion.section>
  );
}

export function formatTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}
