import { tick } from 'svelte';
import { ENTER_EASING, prefersReducedMotion } from '@scylla/ui';
import { versionAnchor } from '@base/features/onboarding/presentation/presenters/release-notes.presenter.ts';

/** The fade of the highlight of the header of a version that a link opens. */
export const FLASH_MS = 600;
/** The highlight stays this long before it fades: the time of the smooth scroll. */
export const FLASH_HOLD_MS = 400;

/** Scrolls to the section of a version: smooth, or at once with a reduced motion. */
export const scrollToVersion = (version: string): void => {
  document.getElementById(versionAnchor(version))?.scrollIntoView({
    behavior: prefersReducedMotion() ? 'instant' : 'smooth',
    block: 'start',
  });
};

/**
 * A link to a version (`/help/changelog/0.7.3`): the page scrolls to it, and the header of the
 * version shows a highlight that fades. With a reduced motion, the highlight shows and goes with
 * no fade. `hold` keeps the index on the version during the scroll. The version comes from the
 * URL: it is an id, never a selector.
 */
export const revealVersion =
  (version: string | undefined, hold: (anchor: string) => void) =>
  (node: HTMLElement): void => {
    if (!version) return;
    void tick().then(() => {
      const section = document.getElementById(versionAnchor(version));
      if (!section || !node.contains(section)) return;
      hold(versionAnchor(version));
      scrollToVersion(version);
      const reduced = prefersReducedMotion();
      section
        .querySelector<HTMLElement>('[data-part="version-flash"]')
        ?.animate(
          [{ opacity: 1 }, { opacity: 0 }],
          reduced
            ? { duration: FLASH_MS, easing: 'step-end' }
            : { duration: FLASH_MS, delay: FLASH_HOLD_MS, fill: 'backwards', easing: ENTER_EASING },
        );
    });
  };
