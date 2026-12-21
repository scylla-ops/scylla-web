/** The room between a control that gets the focus and the sticky footer above it. */
const GAP_PX = 8;

const FOOTER = '[data-slot=dialog-footer]';

/**
 * On the box of a dialog that scrolls under a sticky footer: when a control of the body gets the
 * focus (the first field at the opening, then Tab), the box scrolls until the bottom edge of the
 * control is 8 px above the footer. The footer is measured at each focus, thus a footer of one,
 * two or three stacked buttons and a note needs no figure. A box with no footer does not move and
 * gets no padding, and a footer behind a second screen (`inert`) does not count.
 *
 * A focus that a pointer gives (mouse, touch, pen) does not scroll: the control must stay under
 * the pointer until its click. A press marks the pointer from `pointerdown` to the end of its
 * `click` (a touch gives the focus after `pointerup`, and a label gives it in its `click`). A
 * key or a `pointercancel` removes the mark.
 */
export const keepFocusAboveFooter = (box: HTMLElement) => {
  const page = box.ownerDocument;
  let pointer = false;
  let release: ReturnType<typeof setTimeout> | undefined;

  const setPointer = (value: boolean) => {
    clearTimeout(release);
    pointer = value;
  };
  const onPointerDown = () => setPointer(true);
  const onPointerEnd = () => setPointer(false);
  // The mark stays until the click and its focus are done.
  const onClick = () => {
    clearTimeout(release);
    release = setTimeout(() => (pointer = false));
  };

  const onFocusIn = (event: FocusEvent) => {
    const control = event.target;
    if (pointer || !(control instanceof HTMLElement) || control === box) return;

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
  box.addEventListener('pointerdown', onPointerDown, true);
  page.addEventListener('click', onClick, true);
  page.addEventListener('pointercancel', onPointerEnd, true);
  page.addEventListener('keydown', onPointerEnd, true);
  return () => {
    clearTimeout(release);
    box.removeEventListener('focusin', onFocusIn);
    box.removeEventListener('pointerdown', onPointerDown, true);
    page.removeEventListener('click', onClick, true);
    page.removeEventListener('pointercancel', onPointerEnd, true);
    page.removeEventListener('keydown', onPointerEnd, true);
  };
};
