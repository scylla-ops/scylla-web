import { msg } from '@lingui/core/macro';
import type { MessageDescriptor } from '@lingui/core';
import type { BadgeTone } from '@scylla/ui/primitives';

export type StatusKey =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'skipped'
  | 'cancelled'
  | 'orphaned'
  | 'awaiting_approval'
  | 'unknown';

export interface StatusConfig {
  /** A descriptor: this table is built at import time. */
  label: MessageDescriptor;
  /** The tone of its `<Badge variant='tint'>`. The text of a status stays neutral. */
  tone: BadgeTone;
  barClassName: string;
  barHoverClassName: string;
}

export const STATUS_CONFIG: Record<StatusKey, StatusConfig> = {
  running: {
    label: msg`Running`,
    tone: 'running',
    barClassName: 'bg-status-running/80 animate-[smooth-pulse_2s_infinite]',
    barHoverClassName: 'ring-4 ring-status-running/30 ring-inset hover:scale-y-110',
  },

  pending: {
    label: msg`Pending`,
    tone: 'queued',
    barClassName: 'bg-status-queued/40',
    barHoverClassName: 'hover:bg-status-queued/70 hover:scale-y-110',
  },
  completed: {
    label: msg`Success`,
    tone: 'passed',
    barClassName: 'bg-status-passed',
    barHoverClassName: 'hover:bg-status-passed/80 hover:scale-y-110',
  },
  failed: {
    label: msg`Failed`,
    tone: 'failed',
    barClassName: 'bg-status-failed/80',
    barHoverClassName: 'hover:bg-status-failed hover:scale-y-110',
  },
  skipped: {
    label: msg`Skipped`,
    tone: 'skipped',
    barClassName: 'bg-status-skipped/35',
    barHoverClassName: 'hover:bg-status-skipped/60 hover:scale-y-110',
  },
  orphaned: {
    label: msg`Orphaned`,
    tone: 'canceled',
    barClassName: 'bg-status-canceled/80',
    barHoverClassName: 'hover:bg-status-canceled hover:scale-y-110',
  },
  cancelled: {
    label: msg`Cancelled`,
    tone: 'canceled',
    barClassName: 'bg-status-canceled/60',
    barHoverClassName: 'hover:bg-status-canceled/90 hover:scale-y-110',
  },
  awaiting_approval: {
    label: msg`Waiting for approval`,
    tone: 'queued',
    barClassName: 'bg-status-queued/40',
    barHoverClassName: 'hover:bg-status-queued/70 hover:scale-y-110',
  },
  // A state this build does not know: shown as it is.
  unknown: {
    label: msg`Unknown`,
    tone: 'muted',
    barClassName: 'bg-muted-foreground/15',
    barHoverClassName: 'hover:bg-muted-foreground/40 hover:scale-y-110',
  },
};

/** Falls back to `pending`. */
export const getStatusConfig = (status: string): StatusConfig =>
  STATUS_CONFIG[status as StatusKey] ?? STATUS_CONFIG.pending;
