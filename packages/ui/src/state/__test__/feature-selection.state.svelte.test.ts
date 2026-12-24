import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { flushSync } from 'svelte';
import { selectionStore } from '../../stores/selection.store.ts';
import {
  createFeatureSelection,
  type FeatureSelectionOptions,
} from '../feature-selection.state.svelte.ts';

let destroy: Array<() => void> = [];

beforeEach(() => selectionStore.setState({ selectedIds: {} }));

afterEach(() => {
  destroy.forEach(stop => stop());
  destroy = [];
});

const ids = ['a', 'b', 'c'];
const stored = () => selectionStore.getState().selectedIds.jobs;

/** A list on the screen, as a component gives it: `show` changes its rows, `leave` unmounts it. */
const listOf = (first: string[], options?: FeatureSelectionOptions) => {
  let rows = $state.raw(first);
  let feature!: ReturnType<typeof createFeatureSelection>;
  const leave = $effect.root(() => {
    feature = createFeatureSelection('jobs', () => rows, options);
  });
  destroy.push(leave);
  flushSync();
  return {
    feature,
    leave,
    show: (next: string[]) => {
      rows = next;
      flushSync();
    },
    /** The rows change, and the effects did not run yet. */
    showWithoutFlush: (next: string[]) => {
      rows = next;
    },
  };
};

describe('createFeatureSelection', () => {
  it('reports nothing selected and allSelected false when the list is empty', () => {
    const { feature } = listOf([]);

    expect(feature.selectedCount).toBe(0);
    expect(feature.allSelected).toBe(false);
  });

  it('reflects the underlying selection through isSelected', () => {
    const { feature } = listOf(ids);

    feature.select('b');

    expect(feature.isSelected('b')).toBe(true);
    expect(feature.isSelected('a')).toBe(false);
  });

  it('turns allSelected true once every id in the list is selected', () => {
    const { feature } = listOf(ids);

    feature.selectAll();

    expect(feature.allSelected).toBe(true);
    expect(feature.selectedCount).toBe(3);
  });

  it('re-reads allIds, so a list that arrives later is the one select-all uses', () => {
    const { feature, show } = listOf([]);

    // A getter: taking the array once would freeze select-all on the empty first render.
    show(ids);
    feature.selectAll();

    expect(feature.selectedIds).toEqual(ids);
  });

  it('empties the selection through headerProps.onClearSelection', () => {
    const { feature } = listOf(ids);
    feature.selectAll();

    feature.headerProps.onClearSelection();

    expect(feature.selectedCount).toBe(0);
  });

  it('omits onDeleteSelection from headerProps when no deleteItem is given', () => {
    const { feature } = listOf(ids);

    expect(feature.headerProps.onDeleteSelection).toBeUndefined();
  });

  it('bulk-deletes every selected id and clears the selection afterwards', async () => {
    const deleteItem = vi.fn().mockResolvedValue(undefined);
    const { feature } = listOf(ids, { deleteItem });
    feature.selectAll();

    await feature.headerProps.onDeleteSelection?.();

    expect(deleteItem.mock.calls.map(([id]) => id as string)).toEqual(ids);
    expect(feature.selectedCount).toBe(0);
  });

  it('still clears the selection when one delete rejects, and counts it apart', async () => {
    const deleteItem = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(undefined);
    const { feature } = listOf(ids, { deleteItem });
    feature.selectAll();

    const result = await feature.headerProps.onDeleteSelection?.();

    expect(result).toEqual({ deletedCount: 2, failedCount: 1 });
    expect(deleteItem).toHaveBeenCalledTimes(3);
    expect(feature.selectedCount).toBe(0);
  });

  it('tells the end of a bulk delete one time, after the last call, also when all are refused', async () => {
    const onDeleteEnd = vi.fn();
    const deleteItem = vi.fn(() => {
      expect(onDeleteEnd).not.toHaveBeenCalled();
      return Promise.reject(new Error('conflict'));
    });
    const { feature } = listOf(ids, { deleteItem, onDeleteEnd });
    feature.selectAll();

    await feature.headerProps.onDeleteSelection?.();

    expect(deleteItem).toHaveBeenCalledTimes(3);
    expect(onDeleteEnd).toHaveBeenCalledOnce();
  });

  it('gives each reason of the refusals one time', async () => {
    const deleteItem = vi.fn((id: string) => Promise.reject(new Error(id === 'a' ? 'busy' : 'gone')));
    const reasonOf = (error: unknown) => (error as Error).message;
    const { feature } = listOf(ids, { deleteItem, reasonOf });
    feature.selectAll();

    const result = await feature.headerProps.onDeleteSelection?.();

    expect(result).toEqual({ deletedCount: 0, failedCount: 3, reasons: ['busy', 'gone'] });
  });
});

describe('the life of a selection', () => {
  it('starts empty for a new list, whatever the last list with the same key left', () => {
    const last = listOf(ids);
    last.feature.selectAll();
    last.leave();

    // The same ids: only the new list tells them apart.
    const { feature } = listOf(ids);

    expect(feature.selectedCount).toBe(0);
    expect(stored()).toEqual([]);
  });

  it('counts and deletes no id that is not in the list, also before the effects run', async () => {
    const deleteItem = vi.fn().mockResolvedValue(undefined);
    const { feature, showWithoutFlush } = listOf(ids, { deleteItem });
    feature.selectAll();

    showWithoutFlush(['b']);
    expect(feature.selectedCount).toBe(1);
    expect(feature.isSelected('a')).toBe(false);
    await feature.headerProps.onDeleteSelection?.();

    expect(deleteItem.mock.calls).toEqual([['b']]);
  });

  it('drops a row that leaves the list, also when it comes back, and keeps the others', () => {
    const { feature, show } = listOf(ids);
    feature.selectAll();

    show(['b', 'c']);
    expect(feature.selectedIds).toEqual(['b', 'c']);
    show(ids);

    expect(feature.selectedIds).toEqual(['b', 'c']);
  });

  it('keeps the selection when a refresh gives the same rows', () => {
    const { feature, show } = listOf(ids);
    feature.select('b');
    const before = stored();

    show([...ids]);

    expect(feature.selectedIds).toEqual(['b']);
    // The store did not change: its readers did not run again.
    expect(stored()).toBe(before);
  });

  it('lets the list that leaves change nothing in the selection of the new one', () => {
    const leaving = listOf(ids);
    const { feature } = listOf(['d', 'e']);
    feature.select('d');

    // The two pages are on the screen during the transition.
    leaving.show([]);

    expect(feature.selectedIds).toEqual(['d']);
  });

  it('keeps the selection of the next list when a slow delete ends', async () => {
    let end!: () => void;
    const deleteItem = vi.fn(() => new Promise<void>(resolve => (end = resolve)));
    const last = listOf(['a'], { deleteItem });
    last.feature.selectAll();
    const deleting = last.feature.headerProps.onDeleteSelection?.();
    last.leave();
    const { feature } = listOf(['d', 'e']);
    feature.select('d');

    end();
    await deleting;

    expect(feature.selectedIds).toEqual(['d']);
  });

  /** A delete of "a" that waits. The rows can change before `end`. */
  const slowDelete = () => {
    let end!: () => void;
    const deleteItem = vi.fn(() => new Promise<void>(resolve => (end = resolve)));
    const list = listOf(ids, { deleteItem });
    list.feature.select('a');
    const running = list.feature.headerProps.onDeleteSelection?.();
    return { ...list, finish: () => (end(), running) };
  };

  it('says that a delete runs, also in a list that opens again before its end', async () => {
    const { feature, leave, finish } = slowDelete();
    expect(feature.headerProps.deleting).toBe(true);

    leave();
    const again = listOf(ids);
    expect(again.feature.headerProps.deleting).toBe(true);
    // The rows of another project: nothing of them is in the delete.
    again.show(['d', 'e']);
    expect(again.feature.headerProps.deleting).toBe(false);
    again.show(ids);

    await finish();
    expect(again.feature.headerProps.deleting).toBe(false);
  });

  it('says that no delete runs after a call that fails', async () => {
    const deleteItem = vi.fn(() => {
      throw new Error('no transport');
    });
    const { feature } = listOf(ids, { deleteItem });
    feature.select('a');

    const result = await feature.headerProps.onDeleteSelection?.();

    expect(result).toEqual({ deletedCount: 0, failedCount: 1 });
    expect(feature.headerProps.deleting).toBe(false);
  });

  it('leaves nothing selected after a delete, also a row that was selected while it ran', async () => {
    const { feature, show, finish } = slowDelete();
    feature.select('b');
    // The list gets a new row, and loses the deleted one.
    show(['new', 'b', 'c']);
    feature.select('new');

    await finish();

    expect(feature.selectedIds).toEqual([]);
    expect(stored()).toEqual([]);
  });

  it('keeps the selection of another page of the list when a slow delete ends', async () => {
    const { feature, show, finish } = slowDelete();
    show(['d', 'e']);
    feature.select('d');

    await finish();

    expect(feature.selectedIds).toEqual(['d']);
  });
});
