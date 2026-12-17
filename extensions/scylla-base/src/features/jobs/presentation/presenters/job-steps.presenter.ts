import { t } from '@scylla/ui/i18n';
import type { JobStatus } from '@shared/domain/structs/job-status.struct.ts';
import type {
  JobEntity,
  JobNodeExecution,
  NodeExecutionState,
} from '@base/features/jobs/domain/entities/job.entity.ts';
import { jobGitMessages } from '@base/features/jobs/presentation/messages/job-git.messages.ts';
import { jobsMessages } from '@base/features/jobs/presentation/messages/jobs.messages.ts';

/** The node id of the log lines of the checkout. A node of a pipeline cannot start with a dot. */
export const CHECKOUT_STEP_ID = '.checkout';

export const RUNNER_STEP_ID = '.runner';

export const isBuiltInStep = (stepId: string): boolean =>
  stepId === CHECKOUT_STEP_ID || stepId === RUNNER_STEP_ID;

export const stepTitle = (stepId: string): string => {
  if (stepId === CHECKOUT_STEP_ID) return t(jobGitMessages.checkout);
  if (stepId === RUNNER_STEP_ID) return t(jobsMessages.runnerStep);
  return stepId;
};

const RUNNER_STATE: Record<JobStatus, NodeExecutionState> = {
  pending: 'pending',
  awaiting_approval: 'pending',
  running: 'running',
  completed: 'completed',
  failed: 'failed',
  orphaned: 'failed',
  cancelled: 'cancelled',
  unknown: 'unknown',
};

const builtIn = (
  id: string,
  state: NodeExecutionState,
  startedAt: string | undefined,
  finishedAt: string | undefined,
): JobNodeExecution => ({
  id,
  state,
  startedAt,
  finishedAt,
  attempts: 0,
  maxAttempts: 1,
  ports: [],
});

/**
 * The steps of the page: the built-in checkout, then the lines of the runner when the log has
 * some, then the nodes.
 */
export const stepsOf = (job: JobEntity, runnerLog = false): JobNodeExecution[] => {
  const steps: JobNodeExecution[] = [];
  if (job.checkout) {
    const { state, startedAt, finishedAt } = job.checkout;
    steps.push(builtIn(CHECKOUT_STEP_ID, state, startedAt, finishedAt));
  }
  if (runnerLog) {
    steps.push(builtIn(RUNNER_STEP_ID, RUNNER_STATE[job.status], job.startedAt, job.finishedAt));
  }
  return steps.length ? [...steps, ...job.nodeExecutions] : job.nodeExecutions;
};
