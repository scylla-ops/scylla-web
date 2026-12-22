import type { Attachment } from 'svelte/attachments';

const COMPACT_WIDTH_PX = 70;

export interface CompactContainer {
  readonly isCompact: boolean;
  /** False until the first measurement: `isCompact` is a guess before it. */
  readonly measured: boolean;
  measure: Attachment<HTMLElement>;
}

/**
 * True when an element is too narrow to lay its content out inline, so a row
 * action bar can fall back to a menu. Uses the element's own width, not the viewport's.
 * `threshold`: a getter when it can change, e.g. with the columns of a table.
 */
export const createCompactContainer = (
  threshold: number | (() => number) = COMPACT_WIDTH_PX,
): CompactContainer => {
  let width = $state<number | null>(null);
  const isCompact = $derived(
    width !== null && width < (typeof threshold === 'function' ? threshold() : threshold),
  );

  const measure: Attachment<HTMLElement> = node => {
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        width = entry.contentRect.width;
      }
    });
    observer.observe(node);

    return () => observer.disconnect();
  };

  return {
    get isCompact() {
      return isCompact;
    },
    get measured() {
      return width !== null;
    },
    measure,
  };
};
