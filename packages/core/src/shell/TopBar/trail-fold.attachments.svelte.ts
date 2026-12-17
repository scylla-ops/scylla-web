import { untrack } from 'svelte';
import { foldTrail, type TrailFold } from './trail-fold.ts';

interface Options {
  /** The trail of now: a new trail is measured again after the DOM update. */
  trail: readonly unknown[];
  /** True when the first crumb is the root. */
  root: boolean;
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
    const { root, onFold } = untrack(options);
    const gap = Number.parseFloat(getComputedStyle(copy).columnGap) || 0;
    onFold(
      foldTrail([...copy.querySelectorAll('[data-measure="crumb"]')].map(widthOf), {
        joint: widthOf(copy.querySelector('[data-measure="separator"]')) + 2 * gap,
        button: widthOf(copy.querySelector('[data-measure="fold"]')),
        available: widthOf(row),
        root,
      }),
    );
  };

  $effect(() => {
    const { trail, root } = options();
    void trail;
    void root;
    measure();
  });

  const observer = new ResizeObserver(measure);
  observer.observe(row);
  observer.observe(copy);
  return () => observer.disconnect();
};
