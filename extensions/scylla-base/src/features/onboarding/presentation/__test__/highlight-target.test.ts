import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setNavLinks, type AppNavLink } from '@scylla/core-sdk';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import type * as PlatformContext from '@platform/context';
import { contextStore } from '@platform/context';
import { commandBarRequests } from '@shared/presentation/command-bar-request.state.svelte.ts';
import { highlightAction } from '../highlight-target.ts';

const navigate = vi.hoisted(() => ({
  goToWorkspaceRoute: vi.fn(),
  goToCreatePipeline: vi.fn(),
  navigateTo: vi.fn(),
}));
vi.mock('@platform/context', async importOriginal => ({
  ...(await importOriginal<typeof PlatformContext>()),
  scyllaNavigate: {
    goToWorkspaceRoute: navigate.goToWorkspaceRoute,
    goToCreatePipeline: navigate.goToCreatePipeline,
  },
  navigateTo: navigate.navigateTo,
}));

const grant = (permissions: Permission[]) =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        {
          scope: PermissionScope.WORKSPACE,
          scopeId: 'ws-1',
          access: { kind: 'restricted', permissions },
        },
      ],
    },
  });

beforeEach(() => {
  contextStore.setState({
    workspace: { id: 'ws-1', name: 'acme', slug: 'acme' },
    project: { id: null, name: null },
  });
  vi.clearAllMocks();
});
afterEach(() => {
  permissionsStore.setState({ permissions: null });
  setNavLinks(() => []);
});

describe('highlightAction', () => {
  it('opens a page of the workspace for a user who may open it, and gives no link to others', () => {
    const target = {
      kind: 'page',
      url: 'access/members',
      permission: Permission.LIST_WORKSPACE_MEMBERS,
    } as const;

    grant([]);
    expect(highlightAction(target)).toBeNull();

    grant([Permission.LIST_WORKSPACE_MEMBERS]);
    highlightAction(target)?.();
    expect(navigate.goToWorkspaceRoute).toHaveBeenCalledWith('access/members');
  });

  it('opens the first page of the administration, only for a person who has one', () => {
    expect(highlightAction({ kind: 'admin' })).toBeNull();

    setNavLinks(() => [
      {
        href: '/admin/settings',
        url: 'settings',
        title: { id: 'settings' },
        section: { id: 'instance', title: { id: 'instance' } },
      } satisfies AppNavLink,
    ]);
    highlightAction({ kind: 'admin' })?.();
    expect(navigate.navigateTo).toHaveBeenCalledWith('/admin/settings');
  });

  it('opens the command bar', () => {
    const before = commandBarRequests();

    highlightAction({ kind: 'action', id: 'open-command-bar' })?.();

    expect(commandBarRequests()).toBe(before + 1);
  });

  it('opens the templates of a new pipeline in the open project, else the projects', () => {
    const target = { kind: 'action', id: 'new-pipeline' } as const;

    grant([]);
    expect(highlightAction(target)).toBeNull();

    grant([Permission.CREATE_PIPELINE]);
    highlightAction(target)?.();
    expect(navigate.goToWorkspaceRoute).toHaveBeenCalledWith('projects');

    contextStore.setState({ project: { id: 'p-1', name: 'api' } });
    highlightAction(target)?.();
    expect(navigate.goToCreatePipeline).toHaveBeenCalledOnce();
  });
});
