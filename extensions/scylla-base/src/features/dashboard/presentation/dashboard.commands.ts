import { msg } from '@lingui/core/macro';
import LayoutDashboardIcon from '@lucide/svelte/icons/layout-dashboard';
import { Permission } from '@platform/authz';
import { routeParams, type CreateCommand } from '@scylla/core-sdk';

export const dashboardCommands: readonly CreateCommand[] = [
  {
    id: 'dashboard.create',
    kind: 'create',
    title: msg`New dashboard`,
    keywords: msg`create add widgets overview`,
    icon: LayoutDashboardIcon,
    permission: Permission.READ_WORKSPACE,
    // The form needs the state of the page, which opens it with `?newDashboard`.
    form: {
      path: () => {
        const { workspaceSlug } = routeParams();
        return workspaceSlug ? `/${workspaceSlug}/dashboard?newDashboard` : null;
      },
    },
  },
];
