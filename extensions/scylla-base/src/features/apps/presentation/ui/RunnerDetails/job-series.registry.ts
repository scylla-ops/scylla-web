import type { MessageDescriptor } from '@lingui/core';
import type { JobOutcomes } from '@base/features/apps/domain/structs/runner-stats.struct.ts';
import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';

export interface JobSeries {
  key: keyof JobOutcomes;
  color: string;
  label: MessageDescriptor;
}

/** The ends of the jobs in a stacked bar, from the bottom. */
export const JOB_SERIES: readonly JobSeries[] = [
  { key: 'completed', color: 'bg-status-passed', label: messages.completed },
  { key: 'failed', color: 'bg-status-failed', label: messages.failed },
  { key: 'cancelled', color: 'bg-status-canceled', label: messages.cancelled },
  { key: 'orphaned', color: 'bg-status-skipped', label: messages.orphaned },
];
