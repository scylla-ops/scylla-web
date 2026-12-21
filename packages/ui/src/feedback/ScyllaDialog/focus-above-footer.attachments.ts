/** The room between a control that gets the focus and the sticky footer above it. */
const GAP_PX = 8;

const FOOTER = '[data-slot=dialog-footer]';

/**
 * On the box of a dialog that scrolls under a sticky footer: when a control of the body gets the
 * focus (the first field at the opening, then Tab), the box scrolls until the bottom edge of the
 * control is 8 px above the footer. The footer is measured at each focus, thus a footer of one,
 * two or three stacked buttons and a note needs no figure. A box with no footer does not move and
 * gets no padding, and a footer behind a second screen (`inert`) does not count.
 */
export const keepFocusAboveFooter = (box: HTMLElement) => {
  const onFocusIn = (event: FocusEvent) => {
    const control = event.target;
    if (!(control instanceof HTMLElement) || control === box) return;

    const footer = [...box.querySelectorAll<HTMLElement>(FOOTER)].find(
      candidate => !candidate.closest('[inert]'),
    );
    if (!footer || footer.contains(control)) return;

    // The box zooms in when it opens: the rects have its scale, the scroll offsets do not.
    const boxRect = box.getBoundingClientRect();
    const scale = box.offsetHeight > 0 ? boxRect.height / box.offsetHeight : 1;
    const controlRect = control.getBoundingClientRect();
    const hidden = (controlRect.bottom - footer.getBoundingClientRect().top) / scale + GAP_PX;
    if (hidden <= 0) return;

    // A control taller than the room keeps its top edge in the box.
    const roomAbove = Math.max(0, (controlRect.top - boxRect.top) / scale);
    box.scrollTop += Math.min(hidden, roomAbove);
  };

  box.addEventListener('focusin', onFocusIn);
  return () => box.removeEventListener('focusin', onFocusIn);
};
