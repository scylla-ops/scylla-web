import type { Attachment } from 'svelte/attachments';

/** The rows of the table layout of `DataTable`. The cards of a phone are not counted. */
const ROW_SELECTOR = 'tr[data-part="data-table-row"]';

export interface MeasuredRowHeight {
  /** The step from a row to the next one, in px: `null` until a row has a layout. */
  readonly height: number | null;
  /** On the box that holds the table. */
  measure: Attachment<HTMLElement>;
}

/** The tallest row and the gap after it: a page of the next rows fits too. */
const readStep = (container: HTMLElement): number | null => {
  const rows = container.querySelectorAll<HTMLElement>(ROW_SELECTOR);
  const tallest = Math.max(0, ...Array.from(rows, row => row.getBoundingClientRect().height));
  // No row, or no layout (hidden, jsdom).
  if (tallest === 0) return null;
  const gap = Number.parseFloat(getComputedStyle(rows[0].parentElement!).rowGap) || 0;
  return tallest + gap;
};

/**
 * The height of a row of the table in the box, read from the rows on screen. The content gives
 * the height of a row (a source on two lines, an avatar), so a constant can be wrong both ways.
 *
 * It only grows: a page of short rows after a page of tall ones keeps the tall step, so the size
 * of the page cannot flip between two values. The last value stays when the element goes away.
 */
export const createMeasuredRowHeight = (): MeasuredRowHeight => {
  let height = $state<number | null>(null);

  const read = (container: HTMLElement) => {
    const step = readStep(container);
    if (step !== null && step > (height ?? 0)) height = step;
  };

  const measure: Attachment<HTMLElement> = node => {
    read(node);

    // New rows (data, another page) and a layout that changes (fonts, a column that comes in).
    const mutations = new MutationObserver(() => read(node));
    mutations.observe(node, { childList: true, subtree: true });
    const resizes = new ResizeObserver(() => read(node));
    resizes.observe(node);

    return () => {
      mutations.disconnect();
      resizes.disconnect();
    };
  };

  return {
    get height() {
      return height;
    },
    measure,
  };
};
