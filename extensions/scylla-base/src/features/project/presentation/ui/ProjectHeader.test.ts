import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { selectionStore } from '@scylla/ui/stores';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { withAppQueryClient } from '@test/app-query-client.ts';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import ProjectHeader from './ProjectHeader.svelte';

const toastSuccess = vi.hoisted(() => vi.fn());
const toastWarning = vi.hoisted(() => vi.fn());
vi.mock('svelte-sonner', () => ({
  toast: { success: toastSuccess, warning: toastWarning, error: vi.fn() },
}));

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

const deleteBoth = async () => {
  render(ProjectHeader, {
    counts: { total: 2, pipelines: 0, failed: 0, running: 0, pending: 0 },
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
};

it('shows one message for a delete of two projects: their count', async () => {
  const remove = vi.fn().mockResolvedValue(undefined);
  teardown = [
    withQueryClient().restore,
    withRegistry({ project: { projectRepository: { delete: remove } } }),
  ];
  await deleteBoth();

  await vi.waitFor(() => expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('2 items deleted'));
  expect(remove).toHaveBeenCalledTimes(2);
});

it('shows one message when the server refuses the two projects: the count and the reason, one time', async () => {
  const refusal = new ScyllaError(`The project has a job that runs.`, { code: 'FAILED_PRECONDITION' });
  const report = vi.fn();
  teardown = [
    withAppQueryClient(report),
    withRegistry({
      project: { projectRepository: { delete: vi.fn().mockRejectedValue(refusal) } },
    }),
  ];
  await deleteBoth();

  await vi.waitFor(() =>
    expect(toastWarning).toHaveBeenCalledExactlyOnceWith('0 items deleted, 2 not deleted', {
      description: 'The project has a job that runs.',
    }),
  );
  // The handler of the app shows no message for a mutation that shows its own error.
  expect(report.mock.calls).toEqual([
    [refusal, 'mutation', { showsOwnError: true }],
    [refusal, 'mutation', { showsOwnError: true }],
  ]);
});
