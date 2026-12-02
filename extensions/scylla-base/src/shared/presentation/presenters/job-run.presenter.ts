import type { MessageDescriptor } from '@lingui/core';
import type { JobStatus } from '@shared/domain/structs/job-status.struct.ts';
import { jobRunMessages } from '../messages/job-run.messages.ts';

export interface JobRun {
  id: string;
  status: JobStatus;
  ref?: string;
  title?: string;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  /** Why the server cancelled the job, as a stable code: `QUEUE_FULL`. Unset for another job. */
  cancelReason?: string;
}

/** A job of a pipeline with too many waiting jobs: a newer job cancelled it before an agent took it. */
const QUEUE_FULL = 'QUEUE_FULL';

/**
 * Why the server cancelled a job, as a sentence and as a short tag. `null` for a job that a
 * person cancelled, or for a reason newer than this build.
 */
export const cancelReasonOf = (
  reason: string | undefined,
): { text: MessageDescriptor; tag: MessageDescriptor } | null =>
  reason === QUEUE_FULL
    ? { text: jobRunMessages.queueFull, tag: jobRunMessages.queueFullShort }
    : null;

/** The last 8 characters: the start of an id made from the time is the same for all jobs. */
export const jobShortId = (id: string): string => id.slice(-8);
