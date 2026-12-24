// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { Permission } from '@platform/authz';
import { installTestNavigator } from '@test/navigator.ts';
import { integrationsCommands } from '../integrations.commands.ts';

let navigator: ReturnType<typeof installTestNavigator> | undefined;

afterEach(() => navigator?.restore());

const command = () => {
  const found = integrationsCommands.find(item => item.id === 'integrations.connect-github');
  if (!found || !('path' in found.form)) throw new Error('integrations.connect-github');
  return { permission: found.permission, path: found.form.path() };
};

describe('integrations.connect-github', () => {
  it('opens the page of the workspace, with the permission of its button', () => {
    navigator = installTestNavigator({ params: { workspaceSlug: 'acme' } });

    expect(command()).toEqual({ permission: Permission.MANAGE_VCS_CONNECTIONS, path: '/acme/settings/integrations' });
  });

  it('has no row outside a workspace', () => {
    navigator = installTestNavigator({ pathname: '/admin/users' });

    expect(command().path).toBeNull();
  });
});
