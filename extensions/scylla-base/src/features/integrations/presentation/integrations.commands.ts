import { msg } from '@lingui/core/macro';
import PlugIcon from '@lucide/svelte/icons/plug';
import { Permission } from '@platform/authz';
import { routeParams, type CreateCommand } from '@scylla/core-sdk';

export const integrationsCommands: readonly CreateCommand[] = [
  {
    id: 'integrations.connect-github',
    kind: 'create',
    title: msg`Connect GitHub`,
    keywords: msg`git repository integration app install link`,
    icon: PlugIcon,
    permission: Permission.MANAGE_VCS_CONNECTIONS,
    // The page knows if this server has a GitHub App: its card has the button, or the reason.
    form: {
      path: () => {
        const { workspaceSlug } = routeParams();
        return workspaceSlug ? `/${workspaceSlug}/settings/integrations` : null;
      },
    },
  },
];
