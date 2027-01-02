import type { MessageDescriptor } from '@lingui/core';
import { t } from '@scylla/ui/i18n';
import { isFinishedStatus } from '@shared/domain/structs/job-status.struct.ts';
import { sizeOf } from '@shared/utils/byte-size.ts';
import { formatDateTime, formatDay } from '@shared/utils/date-utils.ts';
import type {
  JobEntity,
  JobFiles,
  JobNodeExecution,
  NodeFiles,
} from '@base/features/jobs/domain/entities/job.entity.ts';
import { jobFilesMessages as messages } from '../messages/job-files.messages.ts';

/** The files of a node, as its row shows them. */
export interface JobFilesRow {
  node: string;
  /** The size of a kept zip: the row then has the download. */
  size?: string;
  text?: string;
  /** More about `text`. */
  hint?: string;
  /** The server did not keep the files, and the person can act on the reason. */
  refused?: true;
  /** The declared paths with no file, in one sentence. */
  missing?: string;
}

type Facts = Omit<JobFilesRow, 'node' | 'missing'>;

export const declaresFiles = (job: JobEntity): boolean => job.nodes.some(node => node.keepsFiles);

const refusal = (message: MessageDescriptor): Facts => ({ text: t(message), refused: true });

/** Nothing recorded, or an outcome newer than this build: the state of the node tells the rest. */
const unrecorded = (ended: boolean, run: JobNodeExecution | undefined): Facts => {
  switch (run?.state) {
    case 'completed':
    case 'failed':
      return refusal(messages.notSent);
    case 'skipped':
    case 'cancelled':
      return { text: t(run.startedAt ? messages.stopped : messages.notRun) };
    case 'pending':
      return { text: t(ended ? messages.notRun : messages.waiting) };
    case 'running':
      return { text: t(ended ? messages.stopped : messages.waiting) };
    default:
      return ended ? refusal(messages.notSent) : { text: t(messages.waiting) };
  }
};

/**
 * `null`: the outcome does not tell what happened. An instance that keeps no file now gives no limit,
 * and no last day of a zip of a job that ended: it does not give the zip either.
 */
const recorded = (
  files: NodeFiles | undefined,
  limitBytes: number,
  ended: boolean,
): Facts | null => {
  switch (files?.outcome) {
    case 'kept':
      if (ended && !files.expiresAt) return { text: t(messages.filesOff) };
      return {
        size: sizeOf(files.sizeBytes),
        ...(files.expiresAt && {
          text: t(messages.until(formatDay(files.expiresAt))),
          hint: t(messages.untilHint(formatDateTime(files.expiresAt))),
        }),
      };
    case 'no-file':
      return { text: t(messages.nothingFound) };
    case 'expired':
      return { text: t(messages.expired(formatDay(files.deletedAt))) };
    case 'removed-for-space':
      return { text: t(messages.removedForSpace(formatDay(files.deletedAt))) };
    case 'too-large':
      return refusal(limitBytes ? messages.tooLarge(sizeOf(limitBytes)) : messages.tooLargeNow);
    case 'storage-full':
      return refusal(messages.storageFull);
    default:
      return null;
  }
};

/**
 * One row for each node that declares files, in the order of the nodes: the rows are there from the
 * first render, and only their text changes. Reads `t()`: called in a `$derived`.
 */
export const jobFilesRows = (job: JobEntity, files: JobFiles): JobFilesRow[] => {
  const ended = isFinishedStatus(job.status);
  return job.nodes
    .filter(node => node.keepsFiles)
    .map(({ id }) => {
      const entry = files.nodes.find(({ nodeId }) => nodeId === id);
      const run = job.nodeExecutions.find(execution => execution.id === id);
      const showsMissing = entry?.outcome === 'kept' || entry?.outcome === 'no-file';
      return {
        node: id,
        ...(recorded(entry, files.limitBytes, ended) ?? unrecorded(ended, run)),
        ...(showsMissing &&
          entry.missingPaths.length > 0 && {
            missing: t(messages.noMatch(entry.missingPaths.join(', '))),
          }),
      };
    });
};
