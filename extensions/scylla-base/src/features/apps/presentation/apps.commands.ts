import { msg } from '@lingui/core/macro';
import BlocksIcon from '@lucide/svelte/icons/blocks';
import ServerIcon from '@lucide/svelte/icons/server';
import { Permission } from '@platform/authz';
import { contextStore } from '@platform/context';
import { commandForm, routeParams, type CreateCommand } from '@scylla/core-sdk';
import { toRune } from '@scylla/ui/stores';

const context = toRune(contextStore);

const inWorkspace = (path: string): string | null => {
  const { workspaceSlug } = routeParams();
  return workspaceSlug ? `/${workspaceSlug}/${path}` : null;
};

export const appsCommands: readonly CreateCommand[] = [
  {
    id: 'apps.create-runner',
    kind: 'create',
    title: msg`New runner`,
    keywords: msg`create add connect runner machine`,
    icon: ServerIcon,
    permission: Permission.CREATE_APP,
    available: () => !!context().workspace.id,
    form: { path: () => inWorkspace('runners/new') },
  },
  {
    id: 'apps.create-app',
    kind: 'create',
    title: msg`New app`,
    keywords: msg`create add application machine`,
    icon: BlocksIcon,
    permission: Permission.CREATE_APP,
    available: () => !!context().workspace.id,
    form: commandForm({
      load: () => import('./ui/components/AddAppDialog/AddAppDialog.svelte'),
      props: () => ({
        workspaceId: context().workspace.id ?? '',
        workspaceName: context().workspace.name ?? '',
      }),
    }),
  },
];
