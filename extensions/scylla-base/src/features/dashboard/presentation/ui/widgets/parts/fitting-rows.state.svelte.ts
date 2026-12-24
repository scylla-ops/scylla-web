import type { Attachment } from 'svelte/attachments';

/** With room for fewer rows, a line that counts the others would take the place of too many. */
const MIN_ROWS_OVER_MORE = 2;

/**
 * How many rows of a list fit in its height: a row is whole or absent, never cut in two. Put
 * `attach` on the box that takes the free height, not on the list. `header`: the height that the
 * box gives to another part first. `more`: the height of the last line of `cut`, a row by default.
 */
export const createFittingRows = (row: {
  height: number;
  gap: number;
  header?: number;
  more?: number;
}) => {
  let room = $state<number | null>(null);

  const attach: Attachment<HTMLElement> = node => {
    const measure = () => {
      room = node.clientHeight;
    };
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    measure();
    return () => observer.disconnect();
  };

  /** `max` before the first measure, and where nothing has a size. */
  const of = (max: number): number => {
    if (!room) return max;
    const rows = Math.floor((room - (row.header ?? 0) + row.gap) / (row.height + row.gap));
    return Math.min(max, Math.max(1, rows));
  };

  return {
    attach,
    of,
    /**
     * The rows that show, `max` at most, and how many stay out: a last line under the rows tells
     * this number (`more`).
     */
    cut: <T>(items: readonly T[], max = items.length): { shown: readonly T[]; more: number } => {
      const fit = of(Math.min(max, items.length));
      if (fit >= items.length) return { shown: items, more: 0 };
      const over = room
        ? Math.floor(
            (room - (row.header ?? 0) - (row.more ?? row.height)) / (row.height + row.gap),
          )
        : max - 1;
      const count = Math.min(over, max - 1);
      return count < MIN_ROWS_OVER_MORE
        ? { shown: items.slice(0, fit), more: 0 }
        : { shown: items.slice(0, count), more: items.length - count };
    },
  };
};
