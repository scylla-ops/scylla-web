import { getQueryClient } from '@scylla/core-sdk';
import { navigateTo, openWorkspace } from '@platform/context';
import { workspaceQueries, MY_WORKSPACES_QUERY_KEY } from '@base/features/workspace';

/**
 * Makes the workspace that the user just joined the active one, and opens it. It asks nothing: a
 * caller that opens over a page asks its guard (`holdsLeave`) before it accepts the invitation.
 */
export const openJoinedWorkspace = async (workspaceId: string): Promise<void> => {
  const client = getQueryClient();
  await client.invalidateQueries({ queryKey: MY_WORKSPACES_QUERY_KEY() });
  const workspaces = await client.fetchQuery(workspaceQueries.mine());
  const workspace = workspaces.find(item => item.id === workspaceId);
  if (!workspace) {
    navigateTo('/', { replace: true });
    return;
  }
  openWorkspace(workspace, undefined, { replace: true });
};
