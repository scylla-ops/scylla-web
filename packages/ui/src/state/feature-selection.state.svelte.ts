import { selectionStore } from '../stores/selection.store.ts';
import { toRune } from '../stores/to-rune.adapter.svelte.ts';
import { createSelection } from './selection.state.svelte.ts';

export interface FeatureSelectionOptions {
  /**
   * When set, deleting the selection calls it for every selected id. Nothing is selected in the list
   * when the calls end.
   */
  deleteItem?: (id: string) => Promise<unknown>;
  /** The text of a refusal of `deleteItem`, for the one message of a bulk delete. */
  reasonOf?: (error: unknown) => string;
  /** When the calls of a bulk delete ended, also with refusals: read the list again. */
  onDeleteEnd?: () => void;
}

/** What a bulk delete did: one refused item does not stop the others. */
export interface BulkDeleteResult {
  deletedCount: number;
  failedCount: number;
  /** Why the server refused the items, each reason one time. */
  reasons?: readonly string[];
}

export interface FeatureSelectionHeaderProps {
  selectedCount: number;
  allSelected: boolean;
  /** A bulk delete takes a row of the screen, also one that a page before this one started. */
  deleting: boolean;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onDeleteSelection?: () => Promise<BulkDeleteResult>;
}

export interface FeatureSelection {
  readonly selectedIds: string[];
  readonly selectedCount: number;
  readonly allSelected: boolean;
  select: (id: string) => void;
  isSelected: (id: string) => boolean;
  selectAll: () => void;
  clearSelection: () => void;
  /** Spread onto `<FeatureHeader>`. */
  readonly headerProps: FeatureSelectionHeaderProps;
}

/**
 * The selection of the list on the screen, for its header and its bulk actions. `allIds` gives the
 * ids of the rows on the screen, and only them: a bulk action never takes another id. It is a
 * getter: the list arrives and changes after the first render.
 *
 * A new list starts with nothing selected, and a row that leaves the list is no longer selected,
 * also when it comes back. Call it during component initialisation, or in an `$effect.root`: it
 * needs an effect.
 */
export const createFeatureSelection = (
  key: string,
  allIds: () => string[],
  { deleteItem, reasonOf, onDeleteEnd }: FeatureSelectionOptions = {},
): FeatureSelection => {
  const selection = createSelection(key);
  const read = toRune(selectionStore);
  // During a page transition, the list that leaves has the same key: it loses it here.
  const owner = selectionStore.getState().claim(key);

  // Filtered here too: the effect below runs after the render.
  const selectedIds = $derived.by(() => {
    const ids = allIds();
    return selection.selectedIds.filter(id => ids.includes(id));
  });

  let onScreen: readonly string[] = [];
  $effect(() => {
    onScreen = allIds();
    selectionStore.getState().keepOnly(key, owner, onScreen);
  });

  // The rows on the screen only: a delete in another project does not stop this list.
  const deleting = $derived.by(() => {
    const running = read().deletingIds[key];
    return !!running?.length && allIds().some(id => running.includes(id));
  });

  const selectAll = () => selection.selectAll(allIds());

  const deleteSelection = async (): Promise<BulkDeleteResult> => {
    if (!deleteItem) return { deletedCount: 0, failedCount: 0 };
    const ids = [...selectedIds];
    const rows = allIds();
    selectionStore.getState().startDelete(key, ids);
    // `allSettled`: one failed delete must not stop the others, and it never rejects.
    const results = await Promise.allSettled(ids.map(async id => deleteItem(id)));
    selectionStore.getState().endDelete(key, ids);
    // Also a row that was selected while the calls ran. Not when another list is on the screen now:
    // it has another owner, or another page of the list, which has none of these rows.
    if (onScreen.some(id => rows.includes(id))) selectionStore.getState().keepOnly(key, owner, []);
    onDeleteEnd?.();
    const deletedCount = results.filter(result => result.status === 'fulfilled').length;
    const refusals = results.filter(result => result.status === 'rejected');
    const counts = { deletedCount, failedCount: refusals.length };
    if (!reasonOf) return counts;
    const reasons = refusals.map(({ reason }) => reasonOf(reason));
    return { ...counts, reasons: reasons.filter((reason, index) => reasons.indexOf(reason) === index) };
  };

  return {
    get selectedIds() {
      return selectedIds;
    },
    get selectedCount() {
      return selectedIds.length;
    },
    get allSelected() {
      const ids = allIds();
      return ids.length > 0 && selectedIds.length >= ids.length;
    },
    select: selection.select,
    isSelected: (id: string) => selectedIds.includes(id),
    selectAll,
    clearSelection: selection.clearSelection,

    get headerProps() {
      return {
        selectedCount: this.selectedCount,
        allSelected: this.allSelected,
        deleting,
        onSelectAll: selectAll,
        onClearSelection: selection.clearSelection,
        ...(deleteItem ? { onDeleteSelection: deleteSelection } : {}),
      };
    },
  };
};
