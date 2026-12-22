/**
 * On the part of one step of a dialog (a step of a `stable` dialog, the result that comes in place
 * of a form): when the part comes, the body of the dialog goes back to its top. A dialog of a fixed
 * height keeps its scroll position, so without it a new step, or Back, starts with its title out of
 * view. Put it on an element that is made again at each step (in a `{#key}`, or in a branch of an
 * `{#if}`). At the opening the body is at its top already: nothing moves.
 */
export const startStepAtTop = (step: HTMLElement) => {
  const box = step.closest<HTMLElement>('[data-slot=dialog-content]');
  if (box && box.scrollTop !== 0) box.scrollTop = 0;
};
