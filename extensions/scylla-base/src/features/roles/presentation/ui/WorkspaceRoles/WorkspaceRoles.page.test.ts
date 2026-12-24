import { tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import { permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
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
