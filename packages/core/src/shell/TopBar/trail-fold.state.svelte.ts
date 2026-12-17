import { untrack } from 'svelte';
import type { TrailItem } from './breadcrumbs.ts';
import { trailEntries, trailItemKey, type TrailEntry, type TrailFold } from './trail-fold.ts';

const sameList = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((value, index) => value === b[index]);

/**
 * The fold of the trail of the top bar: which crumbs show, and the fade of an item that comes.
 *
 * The fold keeps the keys of the hidden crumbs, not their indexes. On a navigation, a crumb that
 * stays thus stays in the button until the next measure, and the row does not show the full path
 * for one frame.
 *
 * An item that comes with a new trail fades in. An item that comes because only the fold changed
 * (a resize, a longer name) does not: a change of step has no motion. The fade is a plain value,
 * read when the item mounts: a measure can run before or after the mount in the same flush.
 */
export const createTrailFold = (trail: () => readonly TrailItem[], fadeMs: () => number) => {
  let hiddenKeys = $state<readonly string[]>([]);
  let shownKeys: readonly string[] | undefined;
  let measuredKey: string | undefined;
  let introMs = 0;

  const keys = $derived.by(() => {
    const next = trail().map(trailItemKey);
    // A new trail (not the first paint): the items that come fade in.
    if (shownKeys !== undefined && !sameList(next, shownKeys)) introMs = fadeMs();
    shownKeys = next;
    return next;
  });
  const hidden = $derived(keys.flatMap((key, index) => (hiddenKeys.includes(key) ? [index] : [])));
  const entries = $derived<TrailEntry[]>(trailEntries(trail(), hidden));

  return {
    get entries() {
      return entries;
    },
    /** The fade of an item that mounts now. */
    get introMs() {
      return introMs;
    },
    /** Applies a fold that was measured on the trail of now. */
    set(fold: TrailFold) {
      untrack(() => {
        const next = fold.hidden.map(index => keys[index]);
        const key = keys.join('\n');
        if (sameList(next, hiddenKeys)) {
          measuredKey = key;
          return;
        }
        // The same trail as at the last measure: only the fold changes.
        if (key === measuredKey) introMs = 0;
        measuredKey = key;
        hiddenKeys = next;
      });
    },
  };
};

export type TrailFoldState = ReturnType<typeof createTrailFold>;
