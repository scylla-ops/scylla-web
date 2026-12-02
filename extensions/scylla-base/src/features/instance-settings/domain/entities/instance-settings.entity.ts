export interface InstanceSettings {
  /** False: the server refuses each personal token. */
  personalTokensEnabled: boolean;
  /** The personal tokens that a change of the switch stops or starts again. */
  activePersonalTokens: number;
  /** The workspaces that one user can create. The personal one does not count. */
  workspaceLimit: number;
  /**
   * The jobs of one pipeline that wait for an agent. Past it, a new job cancels the oldest waiting
   * job of the pipeline. 0: no limit.
   */
  pendingJobsLimit: number;
}
