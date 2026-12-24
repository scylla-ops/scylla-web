import type { Attachment } from 'svelte/attachments';
import { prefersReducedMotion } from '../motion/reduced-motion.ts';

/** The fade of 16 px on the side with more, and the 4 px of a focus ring. */
const EDGE_PX = 20;

const SELECTED = '[data-state="active"], [data-state="on"]';

/**
 * The fade and no scroll bar. The row itself also has `relative`, a padding and the scroll class in
 * one string. The important class wins over the scroll bar of the base styles.
 */
export const SCROLL_ROW_CLASS =
  'max-sm:max-w-full max-sm:scroll-px-5 max-sm:overflow-y-hidden max-sm:[scrollbar-width:none]! max-sm:[&::-webkit-scrollbar]:hidden ' +
  'max-sm:data-[more=both]:mask-x-from-[calc(100%-1rem)] max-sm:data-[more=end]:mask-r-from-[calc(100%-1rem)] max-sm:data-[more=start]:mask-l-from-[calc(100%-1rem)]';

/**
 * For a row of tabs or segments that scrolls in itself when it is too wide. It writes the sides
 * with more in `data-more` (`start`, `end` or `both`, none when all fits), and scrolls to the
 * selected item. It moves the row only: `scrollIntoView` also moves the page. The row is
 * positioned: the place of an item is read from it.
 */
export const scrollRow: Attachment<HTMLElement> = node => {
  const markSides = () => {
    const start = node.scrollLeft > 1;
    const end = node.scrollLeft + node.clientWidth < node.scrollWidth - 1;
    if (start || end) node.dataset.more = start && end ? 'both' : start ? 'start' : 'end';
    else delete node.dataset.more;
  };

  let shown: Element | null = null;
  const showSelected = (behavior: ScrollBehavior) => {
    const item = node.querySelector<HTMLElement>(SELECTED);
    shown = item;
    if (!item || node.scrollWidth <= node.clientWidth) return;
    const start = item.offsetLeft - EDGE_PX;
    const end = item.offsetLeft + item.offsetWidth + EDGE_PX - node.clientWidth;
    if (node.scrollLeft > start) node.scrollTo({ left: Math.max(0, start), behavior });
    else if (node.scrollLeft < end) node.scrollTo({ left: end, behavior });
  };

  let width = 0;
  const sizes = new ResizeObserver(() => {
    // Not for a new count in an item: the row stays where the person scrolled it.
    if (node.clientWidth !== width) showSelected('instant');
    width = node.clientWidth;
    markSides();
  });
  const watchItems = () => {
    sizes.disconnect();
    for (const element of [node, ...node.children]) sizes.observe(element);
  };
  const items = new MutationObserver(records => {
    if (records.some(({ type }) => type === 'childList')) watchItems();
    if (node.querySelector(SELECTED) === shown) return;
    showSelected(prefersReducedMotion() ? 'instant' : 'smooth');
  });

  watchItems();
  items.observe(node, { childList: true, subtree: true, attributeFilter: ['data-state'] });
  node.addEventListener('scroll', markSides, { passive: true });
  return () => {
    sizes.disconnect();
    items.disconnect();
    node.removeEventListener('scroll', markSides);
  };
};
