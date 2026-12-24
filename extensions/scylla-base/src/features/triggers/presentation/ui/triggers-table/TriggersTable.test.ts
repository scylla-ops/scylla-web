import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { selectionStore } from '@scylla/ui/stores';
import {
  findFloating,
  openContextMenu,
  render,
  withQueryClient,
  withRegistry,
} from '@test/render.ts';
import { expectLeftColumns } from '@test/table.ts';
import { PermissionScope, permissionsStore } from '@platform/authz';
import type { TriggerEntity } from '@base/features/triggers/domain/entities/trigger.entity.ts';
import TriggersTable from './TriggersTable.svelte';

const toastSuccess = vi.hoisted(() => vi.fn());
vi.mock('svelte-sonner', () => ({ toast: { success: toastSuccess, error: vi.fn() } }));

const trigger = (overrides: Partial<TriggerEntity> = {}): TriggerEntity => ({
  id: 'trigger-1',
  pipelineId: 'pipeline-1',
  name: 'The nightly build of the main branch',
  source: { kind: 'cron', expression: '0 0 * * *' },
  inputs: [],
  enabled: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  fromFile: false,
  ...overrides,
});

let restore: Array<() => void> = [];
let deleteById: ReturnType<typeof vi.fn>;
let setEnabled: ReturnType<typeof vi.fn>;

beforeEach(() => {
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
  toastSuccess.mockClear();
  deleteById = vi.fn(() => Promise.resolve());
  setEnabled = vi.fn((id: string, enabled: boolean) => Promise.resolve(trigger({ id, enabled })));
  restore = [
    withQueryClient().restore,
    withRegistry({ triggers: { triggersRepository: { deleteById, setEnabled } } }),
  ];
});

afterEach(() => {
  cleanup();
  restore.forEach(run => run());
  permissionsStore.setState({ permissions: null });
  selectionStore.setState({ selectedIds: {} });
});

const show = (triggers: TriggerEntity[]) =>
  render(TriggersTable, { triggers, pipelineId: 'pipeline-1', pipelineName: 'build' });

describe('TriggersTable', () => {
  it('puts each column at the left', () => {
    show([trigger()]);

    expectLeftColumns();
  });

  it('gives the whole name in its title: a long name ends with an ellipsis', () => {
    show([trigger()]);

    const name = screen.getByText('The nightly build of the main branch');
    expect(name).toHaveClass('truncate');
    expect(name).toHaveAttribute('data-hint', 'The nightly build of the main branch');
  });

  it('names the menu after the trigger, and gives no action to a trigger of a pipeline file', () => {
    show([trigger(), trigger({ id: 'trigger-2', name: 'push', fromFile: true })]);

    const [, stored, file] = screen.getAllByRole('row');
    expect(
      within(stored).getByRole('button', { name: 'Actions for The nightly build of the main branch' }),
    ).toBeInTheDocument();
    expect(
      within(stored).getByRole('button', { name: 'Fire The nightly build of the main branch now' }),
    ).toBeInTheDocument();
    expect(within(file).queryByRole('button', { name: /^Actions for|^Fire/ })).toBeNull();
    expect(within(file).getByRole('switch', { name: 'Enable push' })).toBeDisabled();
  });

  describe('the delete of a trigger from its row', () => {
    const selected = () => selectionStore.getState().selectedIds.triggers;
    const pickDelete = async (answer: string) => {
      show([trigger({ name: 'nightly' }), trigger({ id: 'trigger-2', name: 'weekly' })]);
      await userEvent.click(screen.getByRole('button', { name: 'Actions for nightly' }));
      await userEvent.click(await findFloating('menuitem', 'Delete'));
      const dialog = await screen.findByRole('alertdialog');
      expect(dialog).toHaveAccessibleName('Delete the trigger “nightly”?');
      await userEvent.click(within(dialog).getByRole('button', { name: answer }));
    };

    it.each([
      [
        'drops the trigger from the selection, and keeps the others',
        ['trigger-1', 'trigger-2'],
        ['trigger-2'],
      ],
      ['selects nothing when the trigger was not selected', ['trigger-2'], ['trigger-2']],
    ])('%s', async (_, before, after) => {
      selectionStore.setState({ selectedIds: { triggers: before } });
      let end = () => {};
      deleteById.mockReturnValue(new Promise<void>(resolve => (end = resolve)));

      await pickDelete('Delete');
      await waitFor(() => expect(deleteById).toHaveBeenCalledWith('trigger-1'));
      expect(selected()).toEqual(before);

      end();
      await waitFor(() =>
        expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('Trigger deleted'),
      );
      expect(selected()).toEqual(after);
    });

    it('keeps the selection when the person cancels, and when the call fails', async () => {
      selectionStore.setState({ selectedIds: { triggers: ['trigger-1'] } });
      await pickDelete('Cancel');
      expect(deleteById).not.toHaveBeenCalled();
      expect(selected()).toEqual(['trigger-1']);

      cleanup();
      deleteById.mockRejectedValue(new Error('refused'));
      await pickDelete('Delete');
      await waitFor(() => expect(deleteById).toHaveBeenCalledOnce());
      await new Promise(resolve => setTimeout(resolve));
      expect(selected()).toEqual(['trigger-1']);
      expect(toastSuccess).not.toHaveBeenCalled();
    });
  });

  describe('the context menu of a row', () => {
    const rowOf = (index: number) => screen.getAllByRole('row')[index];

    it.each([
      [true, ['Fire now', 'Edit', 'Copy ID', 'Disable', 'Delete'], 'Disable'],
      [false, ['Fire now', 'Edit', 'Enable', 'Copy ID', 'Delete'], 'Enable'],
    ])('holds the actions and the switch of a trigger (enabled: %s)', async (enabled, items, item) => {
      show([trigger({ enabled })]);

      expect(await openContextMenu(rowOf(1))).toEqual(items);
      await userEvent.click(await findFloating('menuitem', item));

      await waitFor(() => expect(setEnabled).toHaveBeenCalledWith('trigger-1', !enabled));
    });

    it('holds no action that writes for a reader', async () => {
      permissionsStore.setState({ permissions: { scopes: [] } });
      show([trigger()]);

      expect(await openContextMenu(rowOf(1))).toEqual(['Copy ID']);
    });

    it('is the one of the browser on a trigger of a pipeline file', async () => {
      show([trigger({ fromFile: true })]);

      expect(await fireEvent.contextMenu(rowOf(1))).toBe(true);
      expect(screen.queryByRole('menu', { hidden: true })).toBeNull();
    });
  });
});
