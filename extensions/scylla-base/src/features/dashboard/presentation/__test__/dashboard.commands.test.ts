// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { Permission } from '@platform/authz';
import { installTestNavigator } from '@test/navigator.ts';
import { dashboardCommands } from '../dashboard.commands.ts';

let navigator: ReturnType<typeof installTestNavigator> | undefined;

afterEach(() => navigator?.restore());

const command = () => {
  const found = dashboardCommands.find(item => item.id === 'dashboard.create');
  if (!found || !('path' in found.form)) throw new Error('dashboard.create');
  return { permission: found.permission, path: found.form.path() };
};

describe('dashboard.create', () => {
  it('opens the page of the workspace, with the permission of its button', () => {
    navigator = installTestNavigator({ params: { workspaceSlug: 'acme' } });

    expect(command()).toEqual({ permission: Permission.READ_WORKSPACE, path: '/acme/dashboard?newDashboard' });
  });

  it('has no row outside a workspace', () => {
    navigator = installTestNavigator({ pathname: '/admin/users' });

    expect(command().path).toBeNull();
  });
});
