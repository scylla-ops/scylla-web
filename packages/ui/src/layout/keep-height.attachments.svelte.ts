import type { Attachment } from 'svelte/attachments';

/**
 * Keeps a list at its largest height while a search, a filter or a tab changes its rows, so the
 * part under it does not move. Give it the box of the list, and what the list holds before the
 * search (the count of its items): the box measures itself again when this changes, or when its
 * width changes.
 */
export const keepHeight =
  (content: () => unknown): Attachment<HTMLElement> =>
  node => {
    let width = 0;
    let kept = 0;

    const measure = () => {
      const box = node.getBoundingClientRect();
      width = box.width;
      kept = box.height;
      // Under a list taller than the window, nothing shows: no long empty page for one match.
      node.style.minHeight = `${Math.min(kept, window.innerHeight)}px`;
    };
    const measureAgain = () => {
      node.style.removeProperty('min-height');
      measure();
    };

    $effect(() => {
      content();
      measureAgain();
    });

    const observer = new ResizeObserver(() => {
      const box = node.getBoundingClientRect();
      if (box.width !== width) measureAgain();
      else if (box.height > kept) measure();
    });
    observer.observe(node);

    return () => observer.disconnect();
  };
