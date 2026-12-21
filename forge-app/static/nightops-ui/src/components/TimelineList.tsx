import Lozenge from '@atlaskit/lozenge';
import { AnimatePresence, motion } from 'motion/react';
import type { AuditEvent } from '../api/types';
import { formatTime } from './common';
import { listItemMotion } from './fx';

const TYPE_APPEARANCE: Record<AuditEvent['type'], 'default' | 'inprogress' | 'moved' | 'new' | 'removed' | 'success'> = {
  alert: 'removed',
  investigate: 'inprogress',
  remediate: 'moved',
  verify: 'success',
  escalate: 'removed',
  handover: 'new',
  system: 'default',
};

export function EventType({ type }: { type: AuditEvent['type'] }) {
  return <Lozenge appearance={TYPE_APPEARANCE[type] ?? 'default'}>{type}</Lozenge>;
}

export function TimelineList({ events }: { events: AuditEvent[] }) {
  return (
    <ul className="no-list" aria-live="polite">
      <AnimatePresence initial={false}>
      {events.map((e) => (
        <motion.li key={e.id} {...listItemMotion}>
          <div className="no-row">
            <span className="no-time">{formatTime(e.at)}</span>
            <EventType type={e.type} />
            <span>{e.title}</span>
          </div>
          {e.detail && <div className="no-subtlest" style={{ marginTop: 2 }}>{e.detail}</div>}
        </motion.li>
      ))}
      </AnimatePresence>
    </ul>
  );
}

/** Compact "alert → investigate → remediate → verify ✓" trail, oldest first. */
export function EventTrail({ events }: { events: AuditEvent[] }) {
  const ordered = [...events].sort((a, b) => a.at.localeCompare(b.at));
  return (
    <div className="no-trail">
      {ordered.map((e, i) => (
        <motion.span
          key={e.id}
          className="no-row"
          title={`${formatTime(e.at)} · ${e.title}`}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: i * 0.08 }}
        >
          {i > 0 && <span className="arrow">→</span>}
          <EventType type={e.type} />
        </motion.span>
      ))}
    </div>
  );
}
