import { tick } from 'svelte';

const INVALID = '[aria-invalid="true"], [data-invalid="true"]';
const CONTROL =
  'input:not(:disabled), textarea:not(:disabled), select:not(:disabled), button:not(:disabled), a[href], [tabindex]';

/** A control that the keyboard reaches: a roving group has its other controls at -1. */
const isReachable = (control: HTMLElement): boolean => control.tabIndex >= 0;

/**
 * Gives the focus to the first wrong field of `root`, once its message is on the page. A field is
 * a control with `aria-invalid`, or a group with `data-invalid` (radio cards, a list): then its
 * first control. A part that is `inert` does not count.
 */
export const focusFirstInvalid = async (root: HTMLElement): Promise<void> => {
  await tick();
  for (const field of root.querySelectorAll<HTMLElement>(INVALID)) {
    if (field.closest('[inert]')) continue;
    const target = field.matches('[data-invalid="true"]:not([aria-invalid="true"])')
      ? [...field.querySelectorAll<HTMLElement>(CONTROL)].find(isReachable)
      : field;
    if (!target) continue;
    target.focus();
    // `focus` leaves a field where it is when a sticky row covers it: this reads its scroll margin.
    target.scrollIntoView({ block: 'nearest' });
    return;
  }
};
