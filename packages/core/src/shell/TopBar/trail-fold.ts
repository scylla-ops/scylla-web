import type { TrailItem } from './breadcrumbs.ts';

/** The room of the row of the trail, measured in the bar. */
export interface TrailRoom {
  /** The width between two items: one separator `li` and the two gaps around it. */
  joint: number;
  /** The width of the `li` of the fold button. */
  button: number;
  /** The width of the row. 0 or less: not measured (no layout), the full path shows. */
  available: number;
  /** True when the first item is the root: it stays at the left until the last steps. */
  root: boolean;
}

/** Which items of the trail go into the fold button, in path order. */
export interface TrailFold {
  hidden: number[];
  /** True when the current crumb is cut at its end: no step fits. */
  cutCurrent: boolean;
}

/** The full path: no item in the fold button. */
export const NO_FOLD: TrailFold = { hidden: [], cutCurrent: false };

// A width that is less than one pixel too large is a rounding of the layout, not an overflow.
const ROUNDING_PX = 0.5;

const range = (from: number, to: number): number[] =>
  Array.from({ length: Math.max(0, to - from + 1) }, (_, offset) => from + offset);

/**
 * The steps of the fold, in order: the full path; then the crumbs after the root (or after no
 * item when there is no root) go into the button one at a time, until the last two show; then
 * the current crumb alone after the root; then the current crumb alone after the button.
 */
const stepsOf = (count: number, root: boolean): number[][] => {
  const first = root ? 1 : 0;
  const steps = [[], ...range(first, count - 3).map(last => range(first, last))];
  steps.push(range(first, count - 2));
  if (root) steps.push(range(0, count - 2));
  return steps.filter(
    (hidden, index) => index === 0 || (hidden.length > 0 && !sameList(hidden, steps[index - 1])),
  );
};

const sameList = (a: readonly number[], b: readonly number[]): boolean =>
  a.length === b.length && a.every((value, index) => value === b[index]);

/**
 * The first step of T6 that fits in the row. `widths[i]` is the width of the crumb `li` of the
 * trail item `i`. When no step fits, the last step shows and the current crumb is cut.
 */
export const foldTrail = (widths: readonly number[], room: TrailRoom): TrailFold => {
  if (room.available <= 0) return NO_FOLD;

  const widthOf = (hidden: readonly number[]): number => {
    const shown = widths.filter((_, index) => !hidden.includes(index));
    const parts = shown.length + (hidden.length > 0 ? 1 : 0);
    const items = shown.reduce((sum, width) => sum + width, 0);
    return items + (hidden.length > 0 ? room.button : 0) + Math.max(0, parts - 1) * room.joint;
  };

  const steps = stepsOf(widths.length, room.root);
  const fit = steps.find(hidden => widthOf(hidden) <= room.available + ROUNDING_PX);
  if (fit) return { hidden: fit, cutCurrent: false };
  return { hidden: steps.at(-1) ?? [], cutCurrent: true };
};

/** The key of a crumb: a crumb that keeps it keeps its node, and does not play. */
export const trailItemKey = (item: TrailItem): string =>
  `${item.kind} ${item.pathname} ${item.label}`;

/** One item of the row of the top bar: a crumb, or the fold button at the place of the first hidden crumb. */
export type TrailEntry =
  | { kind: 'crumb'; key: string; item: TrailItem; index: number }
  | { kind: 'fold'; key: 'fold'; items: TrailItem[] };

/** The row of the top bar: the crumbs that show, and the fold button with the hidden ones. */
export const trailEntries = (
  trail: readonly TrailItem[],
  hidden: readonly number[],
): TrailEntry[] => {
  const entries: TrailEntry[] = [];
  trail.forEach((item, index) => {
    if (!hidden.includes(index)) {
      entries.push({ kind: 'crumb', key: trailItemKey(item), item, index });
      return;
    }
    const fold = entries.at(-1);
    if (fold?.kind === 'fold') fold.items.push(item);
    else entries.push({ kind: 'fold', key: 'fold', items: [item] });
  });
  return entries;
};
