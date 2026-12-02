import type { Attachment } from 'svelte/attachments';

/** The element that scrolls the node: its nearest scroll container, else the window. */
const scrollerOf = (node: HTMLElement): HTMLElement | Window => {
  for (let parent = node.parentElement; parent; parent = parent.parentElement) {
    const { overflowY } = getComputedStyle(parent);
    if (overflowY === 'auto' || overflowY === 'scroll') return parent;
  }
  return window;
};

/**
 * Follows the sections of an article (the elements with `data-section`) as the page scrolls:
 * calls `onActive` with the id of the last section, in the order of the page, that reaches the top
 * 40 % of the view, and `''` at the top of the page. A section counts while any part of it is in
 * that band: a scroll back up that takes the next section out of it marks the one before again.
 * A section that comes later (a filter shows it again) is followed too, and a section that goes is
 * no longer. Nothing in a browser with no `IntersectionObserver`: the table of contents then marks
 * no section.
 */
export const followSections =
  (onActive: (id: string) => void): Attachment<HTMLElement> =>
  node => {
    if (typeof IntersectionObserver === 'undefined') return;

    const inBand = new Set<Element>();
    const observed = new Set<Element>();
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) inBand.add(entry.target);
          else inBand.delete(entry.target);
        }
        const last = [...node.querySelectorAll('[data-section]')]
          .filter(section => inBand.has(section))
          .at(-1);
        if (last) onActive(last.id);
      },
      { rootMargin: '0px 0px -60% 0px' },
    );
    const observeSections = () => {
      const sections = new Set(node.querySelectorAll('[data-section]'));
      for (const section of observed) {
        if (sections.has(section)) continue;
        observer.unobserve(section);
        observed.delete(section);
        inBand.delete(section);
      }
      for (const section of sections) {
        if (observed.has(section)) continue;
        observer.observe(section);
        observed.add(section);
      }
    };
    observeSections();
    const sections = new MutationObserver(observeSections);
    sections.observe(node, { childList: true, subtree: true });

    // At the top of the page no section is read yet: the table of contents marks none.
    const scroller = scrollerOf(node);
    const onScroll = () => {
      const top = scroller instanceof HTMLElement ? scroller.scrollTop : scroller.scrollY;
      if (top <= 0) onActive('');
    };
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      observer.disconnect();
      sections.disconnect();
      scroller.removeEventListener('scroll', onScroll);
    };
  };
