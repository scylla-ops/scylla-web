import { createStore } from './create-store.ts';

interface SelectionState {
  selectedIds: Record<string, string[]>;
  select: (key: string, id: string) => void;
  selectAll: (key: string, ids: string[]) => void;
  clearSelection: (key: string) => void;
  getSelectedIds: (key: string) => string[];
  /** The list that holds each key now: only it can take rows away with `keepOnly`. */
  owners: Record<string, symbol>;
  /** A new list takes the key: its selection starts empty. Returns the owner for `keepOnly`. */
  claim: (key: string) => symbol;
  /** Drops the ids that are not in `ids`. No effect for an owner that another list replaced. */
  keepOnly: (key: string, owner: symbol, ids: readonly string[]) => void;
  /** Drops these ids. */
  deselect: (key: string, ids: readonly string[]) => void;
}

export const selectionStore = createStore<SelectionState>((set, get) => ({
  selectedIds: {},

  select: (key, id) =>
    set(state => {
      const current = state.selectedIds[key] ?? [];
      const isSelected = current.includes(id);
      return {
        selectedIds: {
          ...state.selectedIds,
          [key]: isSelected ? current.filter(i => i !== id) : [...current, id],
        },
      };
    }),

  selectAll: (key, ids) =>
    set(state => ({
      selectedIds: {
        ...state.selectedIds,
        [key]: ids,
      },
    })),

  clearSelection: key =>
    set(state => ({
      selectedIds: {
        ...state.selectedIds,
        [key]: [],
      },
    })),

  getSelectedIds: key => get().selectedIds[key] ?? [],

  owners: {},

  claim: key => {
    const owner = Symbol(key);
    set(state => ({
      owners: { ...state.owners, [key]: owner },
      selectedIds: { ...state.selectedIds, [key]: [] },
    }));
    return owner;
  },

  keepOnly: (key, owner, ids) => {
    if (get().owners[key] !== owner) return;
    const current = get().getSelectedIds(key);
    const kept = current.filter(id => ids.includes(id));
    // Each `set` calls the readers: no call when nothing changes.
    if (kept.length < current.length) get().selectAll(key, kept);
  },

  deselect: (key, ids) => {
    const current = get().getSelectedIds(key);
    const kept = current.filter(id => !ids.includes(id));
    if (kept.length < current.length) get().selectAll(key, kept);
  },
}));
