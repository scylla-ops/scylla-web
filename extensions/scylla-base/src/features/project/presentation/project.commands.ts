import { msg } from '@lingui/core/macro';
import FolderPlusIcon from '@lucide/svelte/icons/folder-plus';
import FolderTreeIcon from '@lucide/svelte/icons/folder-tree';
import { Permission } from '@platform/authz';
import { routeParams, type CreateCommand } from '@scylla/core-sdk';

/** The page of the projects opens its form of a new group with `?newGroup`. */
const newGroup = (): string | null => {
  const { workspaceSlug } = routeParams();
  return workspaceSlug ? `/${workspaceSlug}/projects?newGroup` : null;
};

const newProject = (): string | null => {
  const { workspaceSlug } = routeParams();
  return workspaceSlug ? `/${workspaceSlug}/projects/new` : null;
};

export const projectCommands: readonly CreateCommand[] = [
  {
    id: 'project.create',
    kind: 'create',
    title: msg`New project`,
    keywords: msg`create add`,
    icon: FolderPlusIcon,
    permission: Permission.CREATE_PROJECT,
    form: { path: newProject },
  },
  {
    id: 'project.create-group',
    kind: 'create',
    title: msg`New group`,
    keywords: msg`create add folder projects`,
    icon: FolderTreeIcon,
    permission: Permission.UPDATE_PROJECT,
    // As on the page: no new group below `md`.
    available: () => !window.matchMedia('(max-width: 767px)').matches,
    form: { path: newGroup },
  },
];
