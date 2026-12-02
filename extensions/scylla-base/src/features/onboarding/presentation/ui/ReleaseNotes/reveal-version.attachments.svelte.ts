import { tick } from 'svelte';
import { ENTER_EASING, prefersReducedMotion } from '@scylla/ui';
import { versionAnchor } from '@base/features/onboarding/presentation/presenters/release-notes.presenter.ts';
import type { VersionLink } from './version-link.effect.svelte.ts';

/** The fade of the highlight of the header of a version that a link opens. */
export const FLASH_MS = 600;
/** The highlight stays this long before it fades: the time of the smooth scroll. */
export const FLASH_HOLD_MS = 400;

/** Smooth, or at once with a reduced motion. */
const scrollOptions = (): ScrollIntoViewOptions => ({
  behavior: prefersReducedMotion() ? 'instant' : 'smooth',
  block: 'start',
});

/** Scrolls to the section of a version. */
export const scrollToVersion = (version: string): void => {
  document.getElementById(versionAnchor(version))?.scrollIntoView(scrollOptions());
};

const reveal = (node: HTMLElement, version: string, hold: (anchor: string) => void): void => {
  const section = document.getElementById(versionAnchor(version));
  if (!section || !node.contains(section)) return;
  hold(versionAnchor(version));
  section.scrollIntoView(scrollOptions());
  const reduced = prefersReducedMotion();
  section
    .querySelector<HTMLElement>('[data-part="version-flash"]')
    ?.animate(
      [{ opacity: 1 }, { opacity: 0 }],
      reduced
        ? { duration: FLASH_MS, easing: 'step-end' }
        : { duration: FLASH_MS, delay: FLASH_HOLD_MS, fill: 'backwards', easing: ENTER_EASING },
    );
};

/**
 * A link to a version (`/help/changelog/0.7.3`): the link that opened the page, then each link from
 * outside it (`followVersionLink`). The page scrolls to the version, and the header of the version
 * shows a highlight that fades. With a reduced motion, the highlight shows and goes with no fade. A
 * link with no version scrolls to the top of the page (`node`). `hold` keeps the index on the
 * version during the scroll. The version comes from the URL: it is an id, never a selector.
 */
export const revealVersion =
  (link: () => VersionLink | null, hold: (anchor: string) => void) =>
  (node: HTMLElement): void => {
    $effect(() => {
      const current = link();
      if (!current) return;
      // After the search and the kind that the link cleared leave the page.
      void tick().then(() => {
        if (current.version !== undefined) {
          reveal(node, current.version, hold);
          return;
        }
        hold('');
        node.scrollIntoView(scrollOptions());
      });
    });
  };
