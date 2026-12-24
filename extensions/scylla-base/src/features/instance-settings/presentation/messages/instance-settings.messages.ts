import { msg, plural } from '@lingui/core/macro';

export const instanceSettingsMessages = {
  title: msg`Settings`,
  loadError: msg`We couldn't load the settings`,
  workspaceLimit: msg`Workspaces per user`,
  workspaceLimitBody: msg`The number of workspaces that one user can create. The personal workspace does not count, and an instance admin has no limit. A lower number removes no workspace.`,
  limitInvalid: msg`Type a whole number from 0 to 999999999.`,
  workspaceLimitSave: msg`Save`,
  workspaceLimitSaved: msg`The limit of the workspaces is saved`,
  pendingJobsLimit: msg`Waiting jobs per pipeline`,
  pendingJobsLimitBody: msg`The number of jobs of one pipeline that wait for a runner. A new job past this number cancels the oldest waiting job of the pipeline, and Scylla deletes that job after 24 hours. 0 means no limit.`,
  pendingJobsLimitSaved: msg`The limit of the waiting jobs is saved`,
  description: msg`Settings of this Scylla server. Only instance admins see this page.`,
  personalTokens: msg`Personal tokens`,
  personalTokensBody: msg`People can create tokens that act on their behalf. When this is off, all personal tokens stop working. App tokens aren't affected.`,
  hint: msg`Before you turn it off, you'll see how many tokens will stop working. Workspace admins can also turn personal tokens off in their own workspace.`,
  confirmTitle: msg`Turn off personal tokens?`,
  confirmBody: (count: number) =>
    msg`${plural(count, {
      0: 'No active token stops working.',
      one: '# token stops working immediately.',
      other: '# tokens stop working immediately.',
    })} Scripts that use them get "401 Unauthorized". People can't create new tokens. App tokens and CI identities keep working. You can turn them on again: tokens that haven't expired then work again.`,
  confirm: msg`Turn off`,
  turnedOn: msg`Personal tokens turned on`,
  turnedOff: msg`Personal tokens turned off`,
};
