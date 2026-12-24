import { msg } from '@lingui/core/macro';

export const workspaceAdminMessages = {
  newWorkspace: msg`New workspace`,
  title: msg`Workspaces`,
  hint: msg`All the workspaces on this server and their owners. Select one to open it.`,
  search: msg`Find a workspace or an owner`,
  order: msg`Order`,
  orderName: msg`Name`,
  orderNewest: msg`Newest first`,
  orderOldest: msg`Oldest first`,
  orderActivity: msg`Last activity`,

  workspace: msg`Workspace`,
  owner: msg`Owner`,
  members: msg`Members`,
  projects: msg`Projects`,
  created: msg`Created`,
  lastActivity: msg`Last activity`,
  noActivity: msg`No activity`,
  noOwner: msg`No owner`,
  openWorkspace: (name: string) => msg`Open the workspace ${name}`,

  loadError: msg`We couldn't load the workspaces`,
  noWorkspace: msg`No workspace matches`,
  noWorkspaceHint: msg`Try another search.`,
  clearSearch: msg`Clear search`,
};
