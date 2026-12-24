import { untrack } from 'svelte';
import { foldTrail, type TrailFold } from './trail-fold.ts';

interface Options {
  /** The trail of now: a new trail is measured again after the DOM update. */
  trail: readonly unknown[];
  /** True when the first crumb is the root. */
  root: boolean;
  /** The fold button always shows: see `TrailRoom`. */
  always: boolean;
  onFold: (fold: TrailFold) => void;
}

const widthOf = (element: Element | null): number => element?.getBoundingClientRect().width ?? 0;

/**
 * Measures the trail and gives the step of the fold that fits (T6). On the `nav` of the trail:
 * the row (`breadcrumb-list`) gives the room, and the hidden copy of the full row
 * (`breadcrumb-measure`) gives the width of each crumb, of a separator and of the fold button.
 * It measures again after each new trail, and when the row or the copy changes its size.
 */
export const measureTrailFold = (options: () => Options) => (nav: HTMLElement) => {
  const row = nav.querySelector<HTMLElement>('[data-slot="breadcrumb-list"]');
  const copy = nav.querySelector<HTMLElement>('[data-slot="breadcrumb-measure"]');
  if (!row || !copy) return;

  const measure = () => {
    const { root, always, onFold } = untrack(options);
    const gap = Number.parseFloat(getComputedStyle(copy).columnGap) || 0;
    onFold(
      foldTrail([...copy.querySelectorAll('[data-measure="crumb"]')].map(widthOf), {
        joint: widthOf(copy.querySelector('[data-measure="separator"]')) + 2 * gap,
        button: widthOf(copy.querySelector('[data-measure="fold"]')),
        available: widthOf(row),
        root,
        always,
      }),
    );
  };

  $effect(() => {
    const { trail, root, always } = options();
    void trail;
    void root;
    void always;
    measure();
  });

  const observer = new ResizeObserver(measure);
  observer.observe(row);
  observer.observe(copy);
  return () => observer.disconnect();
};

/**
 * Keeps the focus in the trail when the fold button goes while its menu is open (a resize that
 * shows the full path). Without it, the browser gives the focus to `body`. The focus goes to the
 * fold button when there is one again, else to the crumb of the first level of the menu (by its
 * link and its text: the root can have the same link). On the element that holds the button.
 */
export const keepFoldFocus =
  (firstLevel: () => { pathname: string; label: string } | undefined) => (element: HTMLElement) => {
    let nav: HTMLElement | null = null;
    let level: { pathname: string; label: string } | undefined;

    $effect(() => {
      nav ??= element.closest('nav');
      level = firstLevel();
    });

    return () => {
      const button = element.querySelector('[data-slot="breadcrumb-fold"]');
      const trail = nav;
      if (button?.getAttribute('aria-expanded') !== 'true' || !trail) return;
      queueMicrotask(() => {
        if (document.activeElement !== null && document.activeElement !== document.body) return;
        const target =
          trail.querySelector<HTMLElement>('[data-slot="breadcrumb-fold"]') ??
          [...trail.querySelectorAll<HTMLElement>('[data-slot="breadcrumb-list"] a')].find(
            link =>
              link.getAttribute('href') === level?.pathname &&
              link.textContent?.trim() === level.label,
          );
        target?.focus();
      });
    };
  };
