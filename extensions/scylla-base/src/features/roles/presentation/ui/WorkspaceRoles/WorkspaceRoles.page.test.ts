import { tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { addRow, expectAddRow } from '@test/add-row.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import InstanceRolesPage from '../InstanceRoles/InstanceRoles.page.svelte';
import WorkspaceRolesPage from './WorkspaceRoles.page.svelte';

let teardown: Array<() => void> = [];

afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
  contextStore.getState().reset();
});

describe('WorkspaceRolesPage', () => {
  it('refuses only from the answer of the workspace that opens, not from the one before', async () => {
    const listMembers = vi.fn().mockResolvedValue([]);
    teardown = [
      withQueryClient().restore,
      withRegistry({ access: { accessRepository: { listMembers } } }),
    ];
    contextStore.getState().setWorkspace('w-b', 'Bravo', 'bravo');
    permissionsStore.setState({
      permissions: { scopes: [], readFor: { workspaceId: 'w-a', projectId: null } },
    });
    render(WorkspaceRolesPage);

    expect(document.querySelector('[data-slot="page-header"]')).toBeInTheDocument();
    expect(screen.queryByText(/Bravo/)).not.toBeInTheDocument();

    permissionsStore.setState({
      permissions: { scopes: [], readFor: { workspaceId: 'w-b', projectId: null } },
    });
    await tick();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Bravo');
  });
});

describe('the end of the custom roles', () => {
  const role = (key: string, workspaceId?: string) => ({
    key,
    name: key,
    description: '',
    level: 'workspace',
    holder: 'people',
    grantName: key,
    builtin: !workspaceId,
    fullControl: false,
    permissions: [],
    holderCount: 0,
    workspaceId,
  });
  const allow = (permissions: Permission[], scope: PermissionScope, scopeId: string) =>
    permissionsStore.setState({
      permissions: {
        scopes: [{ scope, scopeId, access: { kind: 'restricted', permissions } }],
        readFor: { workspaceId: 'w-a', projectId: null },
      },
    });
  const open = (roles: unknown[]) => {
    const navigator = installTestNavigator({ pathname: '/acme/access/roles' });
    teardown = [
      navigator.restore,
      withQueryClient().restore,
      withRegistry({
        roles: {
          roleRepository: {
            catalog: () => Promise.resolve([]),
            list: () => Promise.resolve(roles),
          },
        },
      }),
    ];
    contextStore.getState().setWorkspace('w-a', 'Acme', 'acme');
    return navigator;
  };

  it('opens the form of a new role, one time on the page', async () => {
    const { navigate } = open([role('deployer', 'w-a'), role('viewer')]);
    allow([Permission.MANAGE_WORKSPACE_ROLES, Permission.LIST_WORKSPACE_ROLES], PermissionScope.WORKSPACE, 'w-a');
    render(WorkspaceRolesPage);
    await expectAddRow('New role');
    expect(document.querySelectorAll('[data-part="add-row"]')).toHaveLength(1);

    await userEvent.click(addRow()!);
    expect(navigate).toHaveBeenCalledWith('/acme/access/roles/new', undefined);
  });

  it('is under the roles of the instance, and goes away in a search', async () => {
    open([role('viewer')]);
    allow([Permission.MANAGE_ROLES, Permission.LIST_ROLES], PermissionScope.SYSTEM, '');
    render(InstanceRolesPage);
    await expectAddRow('New role');

    await userEvent.type(screen.getByRole('searchbox'), 'view');
    await expectAddRow(null);
  });

  it('is not there for a person who may not manage the roles of the instance', async () => {
    open([role('viewer')]);
    allow([Permission.LIST_ROLES], PermissionScope.SYSTEM, '');
    render(InstanceRolesPage);
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(addRow()).toBeNull();
  });
});
