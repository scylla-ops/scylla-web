import type { JobStatus } from '@shared/domain/structs/job-status.struct.ts';

export interface JobEntity {
  id: string;
  pipelineId: string;
  status: JobStatus;
  /** The nodes of the pipeline at the start of the job: the graph that the job ran. */
  nodes: JobNode[];
  nodeExecutions: JobNodeExecution[];
  createdAt: string;
  updatedAt: string;
  /** When a worker picked it up. Unset while pending. */
  startedAt?: string;
  finishedAt?: string;
  /** Why the job failed. Unset for another job. */
  error?: string;
  /** The runner that the server gave the job to. Unset before that, or after its delete. */
  runnerId?: string;
  /** The commit and the event of the job. Unset for a job with no code. */
  source?: JobSource;
  /** Only a job from a fork has one. */
  approval?: JobApproval;
  /** The file of a job of a file pipeline. Unset for a pipeline of the editor. */
  pipelineFile?: PipelineFileRef;
  /** The errors of an invalid pipeline file: the job failed with no node. Unset for a valid file. */
  fileErrors?: PipelineFileError[];
  /** The checkout of the code before the first node. Unset for a job with no checkout. */
  checkout?: JobCheckout;
  /**
   * The labels that the runner of the job must have, each of them: the labels of its pipeline at
   * the creation of the job. Unset: any runner.
   */
  runnerLabels?: string[];
  /**
   * Why a pending job waits, as a stable code: `NO_AGENT_WITH_CHECKOUT`, `NO_AGENT_WITH_ARTIFACTS`
   * when no online runner can send the files of a node, or `NO_AGENT_WITH_LABELS` when none has
   * each label of `runnerLabels`.
   */
  waitingReason?: string;
  /**
   * With `NO_AGENT_WITH_CHECKOUT` or `NO_AGENT_WITH_ARTIFACTS`: the online runners that cannot get
   * the code or send the files. Unset if none.
   */
  unfitRunners?: UnfitRunner[];
  /** The trigger that started the job. Unset for a job that a person, the API or a rerun started. */
  triggerId?: string;
  /**
   * Why the server cancelled the job, as a stable code: `QUEUE_FULL` when newer jobs of its
   * pipeline waited past the limit of the instance. Unset for another job.
   */
  cancelReason?: string;
  /** The files that the nodes keep. Unset when no node declares files, and in the lists of jobs. */
  files?: JobFiles;
}

/**
 * The files of the nodes of a job. `off`: the instance keeps no file. `fork`: the job comes from a
 * fork, whose files are not kept.
 */
export interface JobFiles {
  mode: 'on' | 'off' | 'fork';
  /** The largest sum of the zips of the job. */
  limitBytes: number;
  /** What the server recorded. A node with no entry has nothing recorded. */
  nodes: NodeFiles[];
}

/** `unknown`: an outcome newer than this build. */
export type FilesOutcome =
  'kept' | 'no-file' | 'expired' | 'removed-for-space' | 'too-large' | 'storage-full' | 'unknown';

/** The zip of the files of a node. */
export interface NodeFiles {
  nodeId: string;
  outcome: FilesOutcome;
  sizeBytes: number;
  /** When the server deletes a kept zip. Unset while the job runs. */
  expiresAt?: string;
  deletedAt?: string;
  /** The declared paths with no file. */
  missingPaths: string[];
}

/**
 * An online runner that cannot run a pending job. `update-runner`: its protocol is too old.
 * `install-git`: git does not run on its machine. `unknown`: a reason newer than this build.
 */
export interface UnfitRunner {
  id: string;
  name: string;
  version: string;
  reason: 'update-runner' | 'install-git' | 'unknown';
}

export type GitProvider = 'github' | 'gitlab';

/** A pull request on GitHub, a merge request on GitLab. */
export interface PullRequestRef {
  number: number;
  title: string;
  url: string;
}

export interface JobSource {
  provider: GitProvider;
  /** The full name, for example acme/api. */
  repository: string;
  repositoryUrl: string;
  sha: string;
  commitUrl: string;
  /** Empty for a tag or a SHA. */
  branch: string;
  /** Empty for a branch or a SHA. */
  tag: string;
  pullRequests: PullRequestRef[];
  fromFork: boolean;
  /** The full name of the fork. Empty when the commit is not from a fork. */
  forkRepository: string;
  /** Empty when the provider does not know it. */
  authorLogin: string;
  authorAvatarUrl: string;
  /** The first line of the message of the commit. */
  title: string;
  /** Unset for an event newer than this build. */
  event?: JobEvent;
}

export type ApprovalState = 'waiting' | 'approved' | 'rejected';

export interface JobApproval {
  state: ApprovalState;
  /** The actor that decided. Unset while the job waits. */
  decidedBy?: string;
  decidedAt?: string;
  /** True when the pull request changes a file in .scylla/. */
  changesPipelineFiles: boolean;
  /** The changes of the pull request on the provider. */
  changesUrl: string;
}

export interface PipelineFileRef {
  path: string;
  commitSha: string;
  /** The file at the commit on the provider. */
  url: string;
}

export interface PipelineFileError {
  /** Empty for an error of the lookup that is not about one file. */
  path: string;
  /** From 1. 0 when the error has no place in the file. */
  line: number;
  column: number;
  /** The path of the value, for example nodes[2].needs[0]. */
  field: string;
  message: string;
  warning: boolean;
}

export interface JobCheckout {
  state: NodeExecutionState;
  startedAt?: string;
  finishedAt?: string;
  error?: string;
}

/** The event that started a job with a commit. */
export type JobEvent = 'push' | 'pull_request' | 'tag' | 'manual' | 'provider_rerun' | 'trigger';

/** A job must match each field that is set. A job with no commit matches no filter. */
export interface JobFilter {
  branch?: string;
  event?: JobEvent;
  /** The login of the author of the commit on the provider. */
  authorLogin?: string;
  pullRequest?: number;
}

/** The newest jobs of a workspace that match each field that is set. */
export interface NewestJobsQuery {
  workspaceId: string;
  /** Empty or unset: each status. */
  statuses?: Exclude<JobStatus, 'unknown'>[];
  /** Only the jobs created at this time or later. */
  createdAfter?: Date;
  /** Only the jobs created before this time. */
  createdBefore?: Date;
  /** At most 100. */
  limit: number;
  /**
   * Only the jobs whose number (the last 8 characters of the id), branch, tag, commit title or
   * pipeline name holds this text, in any case. Empty or unset: each job.
   */
  text?: string;
}

/** A need of a node: another node, and one of its ports or none. */
export interface JobNeed {
  node: string;
  port?: string;
}

/**
 * A node of the job, as the graph and the path of the job read it. `run`: a command or a script,
 * which can fail and send its failure to its `error` port.
 */
export interface JobNode {
  id: string;
  kind: 'run' | 'switch' | 'merge';
  deps: JobNeed[];
  /** The ports of a switch: its cases in order, then `otherwise`. */
  ports: string[];
  /** What a run node runs. Unset for another node, and for a step newer than this build. */
  step?: JobNodeStep;
  /** The node declares files to keep. */
  keepsFiles?: true;
}

/** A script with its shell, or a command with its arguments (no shell). */
export interface JobNodeStep {
  shell?: 'sh' | 'bash';
  code: string;
}

/** `unknown`: an outcome newer than this build. */
export type NodeExecutionState =
  'pending' | 'running' | 'completed' | 'failed' | 'cancelled' | 'skipped' | 'unknown';

export interface JobNodeExecution {
  id: string;
  state: NodeExecutionState;
  startedAt?: string;
  finishedAt?: string;
  attempts: number;
  maxAttempts: number;
  /** The ports that a completed switch opened. Empty for another node. */
  ports: string[];
}

export interface JobLog {
  id: string;
  jobId: string;
  nodeId: string;
  stream: string;
  line: string;
  timestamp: string;
}

export interface JobLogStream {
  logs: AsyncIterable<JobLog>;
  cancel: () => void;
}
