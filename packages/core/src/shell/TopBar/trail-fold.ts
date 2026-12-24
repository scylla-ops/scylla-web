import type { TrailItem } from './breadcrumbs.ts';

/** The room of the row of the trail, measured in the bar. */
export interface TrailRoom {
  /** The width between two items: one separator `li` and the two gaps around it. */
  joint: number;
  /** The width of the `li` of the fold button. */
  button: number;
  /** The width of the row. It can be 0: a bar with no room for the trail. */
  available: number;
  /** True when the first item is the root: it stays at the left until the last steps. */
  root: boolean;
  /** The fold button holds more than levels ("Copy link"): it always shows, with one level or more. */
  always?: boolean;
}

/** Which items of the trail go into the fold button, in path order. */
export interface TrailFold {
  hidden: number[];
}

/** The least width of a current crumb that is cut. With less room, the row is the fold button alone. */
export const MIN_CUT_CURRENT_PX = 32;

const range = (from: number, to: number): number[] =>
  Array.from({ length: Math.max(0, to - from + 1) }, (_, offset) => from + offset);

/**
 * The steps of the fold, in order: the full path; then the crumbs after the root (or after no
 * item when there is no root) go into the button one at a time, until the last two show; then
 * the current crumb alone after the root; then the current crumb alone after the button. The
 * root goes into the button only when the button is already in the row: with two crumbs, the
 * icon root and the button have the same width.
 */
const stepsOf = (count: number, root: boolean): number[][] => {
  const first = root ? 1 : 0;
  const steps = [[], ...range(first, count - 3).map(last => range(first, last))];
  steps.push(range(first, count - 2));
  if (root && count > 2) steps.push(range(0, count - 2));
  return steps.filter(
    (hidden, index) => index === 0 || (hidden.length > 0 && !sameList(hidden, steps[index - 1])),
  );
};

const sameList = (a: readonly number[], b: readonly number[]): boolean =>
  a.length === b.length && a.every((value, index) => value === b[index]);

/**
 * The first step of T6 that fits in the row. `widths[i]` is the width of the crumb `li` of the
 * trail item `i`, and the last item is the current crumb. When no step fits, the last step shows
 * and the current crumb is cut. When the cut crumb gets less than `MIN_CUT_CURRENT_PX` (and less
 * than its full width), the row is the fold button alone, and the menu holds each level.
 */
export const foldTrail = (widths: readonly number[], room: TrailRoom): TrailFold => {
  // No layout (jsdom, a bar that is not shown): the copy has no width, and the full path shows.
  const steps = stepsOf(widths.length, room.root).slice(room.always ? 1 : 0);
  if (widths.every(width => width <= 0)) return { hidden: room.always ? (steps[0] ?? []) : [] };

  const widthOf = (hidden: readonly number[]): number => {
    const shown = widths.filter((_, index) => !hidden.includes(index));
    const parts = shown.length + (hidden.length > 0 ? 1 : 0);
    const items = shown.reduce((sum, width) => sum + width, 0);
    return items + (hidden.length > 0 ? room.button : 0) + Math.max(0, parts - 1) * room.joint;
  };

  const fit = steps.find(hidden => widthOf(hidden) <= room.available);
  if (fit) return { hidden: fit };

  const last = steps.at(-1) ?? [];
  const current = widths.at(-1) ?? 0;
  const cut = room.available - (widthOf(last) - current);
  if (cut >= Math.min(current, MIN_CUT_CURRENT_PX)) return { hidden: last };
  return { hidden: range(0, widths.length - 1) };
};

/** The key of a crumb: a crumb that keeps it keeps its node, and does not play. */
export const trailItemKey = (item: TrailItem): string =>
  `${item.kind} ${item.pathname} ${item.label}`;

/** One item of the row of the top bar: a crumb, or the fold button at the place of the first hidden crumb. */
export type TrailEntry =
  | { kind: 'crumb'; key: string; item: TrailItem; index: number }
  | { kind: 'fold'; key: 'fold'; items: TrailItem[] };

/**
 * The row of the top bar: the crumbs that show, and the fold button with the hidden ones. The
 * row has one fold button at most: a crumb between two hidden crumbs goes into it too (a label
 * that changes in a hidden run gives a new key, which the fold does not know yet).
 */
export const trailEntries = (
  trail: readonly TrailItem[],
  hidden: readonly number[],
): TrailEntry[] => {
  const first = Math.min(...hidden);
  const last = Math.max(...hidden);
  const entries: TrailEntry[] = [];
  trail.forEach((item, index) => {
    if (index < first || index > last) {
      entries.push({ kind: 'crumb', key: trailItemKey(item), item, index });
      return;
    }
    const fold = entries.at(-1);
    if (fold?.kind === 'fold') fold.items.push(item);
    else entries.push({ kind: 'fold', key: 'fold', items: [item] });
  });
  return entries;
};
