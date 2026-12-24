import { getQueryClient } from '@scylla/core-sdk';
import { navigateTo, openWorkspace } from '@platform/context';
import { sessionUserId } from '@base/features/login';
import { workspaceQueries, MY_WORKSPACES_QUERY_KEY, type WorkspaceEntity } from '@base/features/workspace';

/**
 * Makes the workspace that the user just joined the active one, and opens it. It asks nothing: a
 * caller that opens over a page asks its guard (`holdsLeave`) before it accepts the invitation.
 */
export const openJoinedWorkspace = async (workspaceId: string): Promise<void> => {
  open((await myWorkspaces()).find(item => item.id === workspaceId));
};

/**
 * Opens the workspace that a new account joined with the sign-up of its invitation. The server
 * gives no id for it: a new account has its own workspace, and this one. False, with no change of
 * page: the workspaces do not tell which one, so this is not the account of the invitation.
 */
export const openInvitedWorkspace = async (): Promise<boolean> => {
  const me = sessionUserId();
  const joined = (await myWorkspaces()).filter(item => item.owner && item.owner.id !== me);
  if (joined.length !== 1) return false;
  open(joined[0]);
  return true;
};

const myWorkspaces = async (): Promise<WorkspaceEntity[]> => {
  const client = getQueryClient();
  await client.invalidateQueries({ queryKey: MY_WORKSPACES_QUERY_KEY() });
  return client.fetchQuery(workspaceQueries.mine());
};

const open = (workspace: WorkspaceEntity | undefined): void => {
  if (workspace) openWorkspace(workspace, undefined, { replace: true });
  else navigateTo('/', { replace: true });
};
