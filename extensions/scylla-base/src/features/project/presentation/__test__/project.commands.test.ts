// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { Permission } from '@platform/authz';
import { installTestNavigator } from '@test/navigator.ts';
import { projectCommands } from '../project.commands.ts';

let navigator: ReturnType<typeof installTestNavigator> | undefined;

afterEach(() => navigator?.restore());

const command = () => {
  const found = projectCommands.find(item => item.id === 'project.create-group');
  if (!found || !('path' in found.form)) throw new Error('project.create-group');
  return { permission: found.permission, path: found.form.path() };
};

describe('project.create-group', () => {
  it('opens the page of the workspace, with the permission of its button', () => {
    navigator = installTestNavigator({ params: { workspaceSlug: 'acme' } });

    expect(command()).toEqual({ permission: Permission.UPDATE_PROJECT, path: '/acme/projects?newGroup' });
  });

  it('has no row outside a workspace', () => {
    navigator = installTestNavigator({ pathname: '/admin/users' });

    expect(command().path).toBeNull();
  });
});
