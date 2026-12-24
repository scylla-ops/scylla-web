import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { selectionStore } from '@scylla/ui/stores';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import type { ProjectCounts } from '@base/features/project/domain/structs/project-search.struct.ts';
import ProjectHeader from './ProjectHeader.svelte';

const toastSuccess = vi.hoisted(() => vi.fn());
vi.mock('svelte-sonner', () => ({ toast: { success: toastSuccess, error: vi.fn() } }));

let teardown: Array<() => void> = [];

beforeEach(() => {
  selectionStore.setState({ selectedIds: {} });
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
});

afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

it('shows one message for a delete of two projects: their count', async () => {
  const remove = vi.fn().mockResolvedValue(undefined);
  teardown = [
    withQueryClient().restore,
    withRegistry({ project: { projectRepository: { delete: remove } } }),
  ];
  render(ProjectHeader, {
    counts: { total: 2, pipelines: 0, failed: 0, running: 0, pending: 0 } as ProjectCounts,
    projectIds: ['project-1', 'project-2'],
    phone: false,
    reordering: false,
    canManageGroups: false,
    onNewGroup: vi.fn(),
  });

  await userEvent.click(screen.getByRole('button', { name: /select all/i }));
  await userEvent.click(screen.getByRole('button', { name: /delete/i }));
  const dialog = within(await screen.findByRole('alertdialog'));
  await userEvent.click(dialog.getByRole('button', { name: 'Delete' }));

  await vi.waitFor(() => expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('2 items deleted'));
  expect(remove).toHaveBeenCalledTimes(2);
});
