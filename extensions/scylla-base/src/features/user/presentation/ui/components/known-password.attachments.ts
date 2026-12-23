/** The room under a part that comes in view, as over the sticky footer of a dialog. */
const GAP_PX = 8;
/** The time in which the box of the part moves (`morphHeight`), with a margin. */
const FOLLOW_MS = 500;

const DIALOG = '[data-slot="dialog-content"]';

/**
 * On the part that holds the error. In a dialog that is too short for it, the content scrolls until
 * the button of the error is in view, and no more. The scroll follows the box while it opens, so the
 * two are one motion. On a page, nothing scrolls: the user did not ask for this section.
 */
export const revealInDialog = (part: HTMLElement) => {
  const dialog = part.closest<HTMLElement>(DIALOG);
  const button = part.querySelector('button');
  if (!dialog || !button) return;

  // The offsets of the layout: a dialog zooms in when it opens, and that changes the rects.
  const bottomOf = (element: HTMLElement) => {
    let bottom = element.offsetHeight;
    for (
      let step: Element | null = element;
      step instanceof HTMLElement && step !== dialog;
      step = step.offsetParent
    ) {
      bottom += step.offsetTop;
    }
    return bottom;
  };

  let start: number | undefined;
  let frame = requestAnimationFrame(function follow(now) {
    start ??= now;
    const top = bottomOf(button) + GAP_PX - dialog.clientHeight;
    if (dialog.scrollTop < top) dialog.scrollTop = top;
    if (dialog.scrollTop < Math.floor(top) && now - start < FOLLOW_MS) {
      frame = requestAnimationFrame(follow);
    }
  });
  return () => cancelAnimationFrame(frame);
};

/**
 * On the part that holds the form. "Try again" goes away with the error: when it has the focus, the
 * first field of the form takes it. Without this, the focus trap of a dialog gives it to the first
 * control of the dialog. A focus that is out of the box does not move.
 */
export const takeFocusFromError = (part: HTMLElement) => {
  const focused = document.activeElement;
  if (!focused || part.contains(focused) || !part.parentElement?.contains(focused)) return;
  part.querySelector<HTMLElement>('[autofocus]')?.focus();
};
