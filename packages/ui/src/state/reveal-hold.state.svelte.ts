/** The double-click time of the systems: a second click comes in less time than this. */
export const REVEAL_HOLD_MS = 500;

/**
 * Keeps the controls of a dialog off for a short time after a value that shows one time (a
 * secret) comes in place of the form. The second click of a double click on the main action then
 * does not land on the button that took its place ("Close", "Open app"), and the value is not
 * lost before the user sees it.
 */
export interface RevealHold {
  /** True from `start()` for `REVEAL_HOLD_MS`. */
  readonly active: boolean;
  /** Call it when the value shows: in the same update, so no frame has the controls on. */
  start(): void;
}

export const createRevealHold = (ms = REVEAL_HOLD_MS): RevealHold => {
  let active = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  $effect(() => () => clearTimeout(timer));

  return {
    get active() {
      return active;
    },
    start() {
      clearTimeout(timer);
      active = true;
      timer = setTimeout(() => (active = false), ms);
    },
  };
};
