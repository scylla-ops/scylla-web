import type { Attachment } from 'svelte/attachments';

/**
 * How many rows of a list fit in its height: a row is whole or absent, never cut in two. Put
 * `attach` on the box that takes the free height, not on the list. `header`: the height that the
 * box gives to another part first.
 */
export const createFittingRows = (row: { height: number; gap: number; header?: number }) => {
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

  return {
    attach,
    /** `max` before the first measure, and where nothing has a size. */
    of: (max: number): number => {
      if (!room) return max;
      const rows = Math.floor((room - (row.header ?? 0) + row.gap) / (row.height + row.gap));
      return Math.min(max, Math.max(1, rows));
    },
  };
};
