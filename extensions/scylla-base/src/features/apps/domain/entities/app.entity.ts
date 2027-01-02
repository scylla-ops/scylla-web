import type { CustomIcon } from '@shared/domain/structs/custom-icon.struct.ts';
import type { JobStatus } from '@shared/domain/structs/job-status.struct.ts';

/**
 * The machine identity of a workspace. A runner is an app that runs jobs (`runner`); a CI or a
 * script is an app that does not. An app proves who it is with a key pair: the private key never
 * leaves its machine.
 */
export interface AppEntity {
  id: string;
  workspaceId: string;
  name: string;
  /** Runs the jobs of the pipelines: a runner. */
  runner: boolean;
  /** A runner with an open stream now. */
  connected: boolean;
  /** Empty if it never connected. */
  lastSeenAt: string;
  /** `null` until a runner said hello. */
  host: AppHost | null;
  /** The last use of the machine of the runner. `null` before its first sample. */
  lastSample?: AppSample | null;
  /** The actor that created the app. The server lets it manage the app with no other role. */
  createdBy: string;
  createdAt: string;
  /** The jobs that the runner holds now: taken and not ended. */
  runningJobs: number;
  /** The jobs at once that the server applies. 0 before the first hello, and for another app. */
  capacity: number;
  /** Empty while the app is enabled. A disabled app gets no token and no job. */
  disabledAt: string;
  /** How the runner fits the server, from the protocol of its last hello. */
  compatibility: RunnerCompatibility;
  /** The features that the server can need and that the runner does not tell, e.g. `checkout`. */
  missingFeatures: string[];
  /**
   * The labels that an admin gave. A pipeline that asks labels runs its jobs only on a runner
   * with each of them, from an admin or from its machine.
   */
  labels: string[];
  /**
   * The labels from the machine of the last hello: the system (`linux`, `macos`, `windows`), the
   * architecture (`x64`, `arm64`) and `container`. Empty before the first hello.
   */
  automaticLabels: string[];
  /** The icon that an admin chose. Absent: the default icon of its kind. */
  icon?: CustomIcon;
}

/**
 * `outdated`: the runner connects and gets only the jobs that it can run. `unsupported`: the
 * server refuses it. `unknown`: not a runner, no hello yet, or a value newer than this build.
 */
export type RunnerCompatibility = 'compatible' | 'outdated' | 'unsupported' | 'unknown';

/** The first runner protocol that gets the code of a job. */
export const CHECKOUT_PROTOCOL = 2;

/** The runner must be updated to run each job of the server. */
export const needsUpdate = (app: Pick<AppEntity, 'compatibility'>): boolean =>
  app.compatibility === 'outdated' || app.compatibility === 'unsupported';

/**
 * What gives a missing feature to the runner: a new runner, or, for `checkout` on a runner with
 * the protocol, git on its machine.
 */
export const featureFixOf = (
  host: Pick<AppHost, 'protocol'>,
  feature: string,
): 'update-runner' | 'install-git' =>
  feature === 'checkout' && host.protocol >= CHECKOUT_PROTOCOL ? 'install-git' : 'update-runner';

/** A sample of the use of the machine of a runner. */
export interface AppSample {
  at: string;
  /** 0 to 100, for all the CPUs of the machine. */
  cpuPercent: number;
  memoryUsedBytes: number;
}

export interface AppHost {
  version: string;
  os: string;
  arch: string;
  hostname: string;
  /** `null` when the runner could not read it. */
  cpuCount: number | null;
  totalMemoryMb: number | null;
  /** The jobs at once that the machine gave in its last hello. `AppEntity.capacity` is the limit. */
  capacity: number;
  /** `docker` or `podman`, or empty: then the nodes with a container do not go to it. */
  containerRuntime: string;
  /** The protocol level of the runner, separate from its version. 0 for a runner before it. */
  protocol: number;
  /** The commit of the build of the runner. Empty when the build has none. */
  build: string;
  /** What the runner can do, e.g. `checkout`. */
  features: string[];
  program: string;
  programVersion: string;
  suggestedLabels: string[];
}

export const OFFICIAL_RUNNER_PROGRAM = 'scylla-runner';

export const isOfficialRunner = (host: Pick<AppHost, 'program'>): boolean =>
  !host.program || host.program === OFFICIAL_RUNNER_PROGRAM;

/** A public key of an app. A revoked key signs nothing any more. */
export interface AppKeyEntity {
  id: string;
  /** The name of the key, for example the host name of its machine. Empty if it has none. */
  label: string;
  createdAt: string;
  /** Empty while the key is valid. */
  revokedAt: string;
  /** The last token that the key signed for. Empty before its first use. */
  lastUsedAt: string;
}

/** A code that a machine uses one time, before its expiry, to join the app with a new key. */
export interface JoinCode {
  code: string;
  expiresAt: string;
}

export interface CreatedApp {
  app: AppEntity;
  joinCode: JoinCode;
  /** `false`: the app exists, but a role `runner` could not be given. The runner takes no job. */
  accessGranted: boolean;
}

export interface AppDetails {
  app: AppEntity;
  keys: AppKeyEntity[];
}

/** `never`: no machine joined yet. `offline`: a runner with no open stream. */
export type AppState = 'online' | 'offline' | 'never';

export const appStateOf = (
  app: Pick<AppEntity, 'runner' | 'connected' | 'lastSeenAt'>,
): AppState => {
  if (app.connected) return 'online';
  if (!app.lastSeenAt) return 'never';
  return app.runner ? 'offline' : 'online';
};

/** A job that the server placed on a runner, as the recent jobs show it. */
export interface AppJob {
  id: string;
  pipelineId: string;
  projectId: string;
  status: JobStatus;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
}

/** The jobs of a runner that match each field that is set. */
export interface AppJobsQuery {
  /** The size of the list. The server gives at most 100 jobs in one page. */
  limit: number;
  /** Empty or unset: each status. */
  statuses?: readonly Exclude<JobStatus, 'unknown'>[];
  /**
   * The number (the last 8 characters of the id), the branch, the tag, the commit title or the
   * pipeline name holds this text, in any case. Empty or unset: each job.
   */
  text?: string;
}

/** The newest jobs of a runner that match a query, newest first. */
export interface AppJobPage {
  jobs: AppJob[];
  /** The server has more jobs that match. */
  more: boolean;
}
