import { tick } from 'svelte';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import RequirePermissionFixture from './RequirePermission.fixture.svelte';

beforeEach(() => {
  permissionsStore.setState({ permissions: null });
  contextStore.getState().reset();
});

describe('RequirePermission', () => {
  it('shows a spinner while the permissions are unknown, never the content or a denial', () => {
    render(RequirePermissionFixture, { permission: Permission.READ_PROJECT });

    expect(screen.queryByText('gated content')).not.toBeInTheDocument();
    expect(screen.queryByText(/don't have the permission/i)).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('renders the content when the user holds the permission', () => {
    permissionsStore.setState({
      permissions: {
        scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
      },
    });
    render(RequirePermissionFixture, { permission: Permission.READ_PROJECT });

    expect(screen.getByText('gated content')).toBeInTheDocument();
  });

  it('renders the denial panel when the user lacks the permission', () => {
    permissionsStore.setState({ permissions: { scopes: [] } });
    render(RequirePermissionFixture, { permission: Permission.READ_PROJECT });

    expect(screen.queryByText('gated content')).not.toBeInTheDocument();
    expect(screen.getByText(/don't have the permission/i)).toBeInTheDocument();
  });

  describe('after a change of context, before the server answers', () => {
    const inWorkspace = (scopeId: string) => ({
      scopes: [
        { scope: PermissionScope.WORKSPACE, scopeId, access: { kind: 'fullControl' as const } },
      ],
    });
    const denial = () => screen.queryByText(/don't have the permission/i);

    it('waits, and says no refusal, while the permissions are those of the old workspace', async () => {
      const { setPermissions } = permissionsStore.getState();
      contextStore.getState().setWorkspace('w-a', 'A', 'a');
      setPermissions({ ...inWorkspace('w-a'), readFor: { workspaceId: 'w-a', projectId: null } });
      render(RequirePermissionFixture, { permission: Permission.READ_PROJECT });
      expect(screen.getByText('gated content')).toBeInTheDocument();

      contextStore.getState().setWorkspace('w-b', 'B', 'b');
      await tick();
      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(denial()).not.toBeInTheDocument();

      setPermissions({ ...inWorkspace('w-b'), readFor: { workspaceId: 'w-b', projectId: null } });
      await tick();
      expect(screen.getByText('gated content')).toBeInTheDocument();
    });

    it('refuses in a new project only from its own answer, and lets the workspace allow at once', async () => {
      const { setPermissions } = permissionsStore.getState();
      const none = { scopes: [] };
      contextStore.getState().setWorkspace('w-a', 'A', 'a');
      contextStore.getState().setProject('p-1', 'P');
      setPermissions({ ...none, readFor: { workspaceId: 'w-a', projectId: null } });
      render(RequirePermissionFixture, { permission: Permission.READ_PROJECT });
      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(denial()).not.toBeInTheDocument();

      setPermissions({ ...none, readFor: { workspaceId: 'w-a', projectId: 'p-1' } });
      await tick();
      expect(denial()).toBeInTheDocument();

      setPermissions({ ...inWorkspace('w-a'), readFor: { workspaceId: 'w-a', projectId: null } });
      await tick();
      expect(screen.getByText('gated content')).toBeInTheDocument();
    });
  });

  it('shows a custom message in the denial panel', () => {
    permissionsStore.setState({ permissions: { scopes: [] } });
    render(RequirePermissionFixture, {
      permission: Permission.READ_PROJECT,
      message: 'Ask for manage-roles.',
    });

    expect(screen.getByText('Ask for manage-roles.')).toBeInTheDocument();
  });
});
