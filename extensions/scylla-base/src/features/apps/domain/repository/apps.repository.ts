import type {
  AppDetails,
  AppEntity,
  AppJob,
  AppJobPage,
  AppJobsQuery,
  AppKeyEntity,
  CreatedApp,
  JoinCode,
} from '../entities/app.entity.ts';
import type { CiIdentityEntity, CreateCiIdentityInput } from '../entities/ci-identity.entity.ts';
import type { ServerInfo } from '../structs/runner-install.struct.ts';
import type { RunnerStats } from '../structs/runner-stats.struct.ts';
import type { StatsPeriod } from '../structs/stats-period.struct.ts';
import type { RunnerChange } from '../structs/runner-access.struct.ts';
import type { RoleGrant } from '../structs/app-grants.struct.ts';
import type { CustomIconChange } from '@shared/domain/structs/custom-icon.struct.ts';
import type {
  ApiToken,
  CreatedToken,
  CreateTokenInput,
} from '@shared/domain/structs/api-token.struct.ts';

export interface AppsRepository {
  getServerInfo(): Promise<ServerInfo>;
  /** `runner`: only the runners, or only the other apps. Absent: every app. */
  listApps(workspaceId: string, runner?: boolean): Promise<AppEntity[]>;
  getApp(appId: string): Promise<AppDetails>;
  /**
   * Gives the first join code of the app. A runner also gets the role `runner`: on the workspace,
   * or on each of `projectIds` when the list is not empty. With no role, it would take no job.
   */
  createApp(
    workspaceId: string,
    name: string,
    runner: boolean,
    projectIds?: readonly string[],
  ): Promise<CreatedApp>;
  deleteApp(appId: string): Promise<void>;
  /** Gives and takes back the role `runner` of a runner, one change after the other. */
  changeRunner(workspaceId: string, appId: string, changes: readonly RunnerChange[]): Promise<void>;
  /** Gives roles to an app, one after the other. */
  grantRoles(workspaceId: string, appId: string, grants: readonly RoleGrant[]): Promise<void>;
  /** A new join code: one more machine, or the same machine with a new key. */
  createJoinCode(appId: string): Promise<JoinCode>;
  revokeKey(appId: string, keyId: string): Promise<void>;
  /** The latest jobs that the server placed on the runner, newest first. */
  listJobs(workspaceId: string, appId: string, limit: number): Promise<AppJob[]>;
  /** The newest jobs of the runner that match the query, in pages of 100 at most. */
  listJobPage(workspaceId: string, appId: string, query: AppJobsQuery): Promise<AppJobPage>;
  /**
   * The job stats of a runner for a period, from the server: by default the last 30 days. The
   * server starts the period at the creation of the runner, and refuses a period that ends before.
   */
  getRunnerStats(appId: string, period?: StatsPeriod): Promise<RunnerStats>;
  /** The job stats of each runner of a workspace with a job in the last 30 days. */
  listRunnerStats(workspaceId: string): Promise<RunnerStats[]>;
  renameKey(appId: string, keyId: string, label: string): Promise<AppKeyEntity>;
  /** A disabled app gets no token and no job; its running jobs stop. */
  disableApp(appId: string): Promise<AppEntity>;
  enableApp(appId: string): Promise<AppEntity>;
  /** Replaces the labels that an admin gives to the app. An empty list removes them. */
  setLabels(appId: string, labels: readonly string[]): Promise<AppEntity>;
  /** Changes the jobs at once of a runner, with no restart. No running job stops. */
  setCapacity(appId: string, capacity: number): Promise<AppEntity>;
  /** The icon of an admin: a glyph in a color, an image, or the default icon again. */
  setIcon(appId: string, change: CustomIconChange): Promise<AppEntity>;
  /** The secret comes one time. */
  createToken(appId: string, input: CreateTokenInput): Promise<CreatedToken>;
  /** Newest first, with the revoked and the expired ones. */
  listTokens(appId: string): Promise<ApiToken[]>;
  revokeToken(appId: string, tokenId: string): Promise<void>;
  addCiIdentity(appId: string, input: CreateCiIdentityInput): Promise<CiIdentityEntity>;
  listCiIdentities(appId: string): Promise<CiIdentityEntity[]>;
  removeCiIdentity(appId: string, identityId: string): Promise<void>;
}
