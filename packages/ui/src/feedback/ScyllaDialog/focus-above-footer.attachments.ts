/** The room between a control that gets the focus and the sticky footer above it. */
const GAP_PX = 8;

const FOOTER = '[data-slot=dialog-footer]';

/** The `input` types that take typed text. A checkbox, a range or a button is not one. */
const TEXT_INPUT_TYPES = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number']);

// jsdom has no `isContentEditable`: the attribute tells it too.
const isEditable = (element: HTMLElement) =>
  element.isContentEditable ||
  ['', 'true', 'plaintext-only'].includes(element.getAttribute('contenteditable') ?? 'false');

const isTextField = (target: EventTarget | null): target is HTMLElement =>
  target instanceof HTMLTextAreaElement ||
  (target instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(target.type)) ||
  (target instanceof HTMLElement && !(target instanceof HTMLInputElement) && isEditable(target));

/**
 * On the box of a dialog that scrolls under a sticky footer: when a control of the body gets the
 * focus (the first field at the opening, then Tab), the box scrolls until the bottom edge of the
 * control is 8 px above the footer. The footer is measured at each focus, thus a footer of one,
 * two or three stacked buttons and a note needs no figure. A box with no footer does not move and
 * gets no padding, and a footer behind a second screen (`inert`) does not count.
 *
 * A focus that a pointer gives (mouse, touch, pen) does not scroll: the control must stay under
 * the pointer until its click. A press marks the pointer from `pointerdown` to the end of its
 * `click` (a touch gives the focus after `pointerup`, and a label gives it in its `click`). A right
 * or a middle press has no `click`: its `pointerup`, `contextmenu` or `auxclick` ends the mark. A
 * key or a `pointercancel` removes the mark. A focus that goes back to the control
 * that had it last (after a select, a menu or a confirm in a portal) does not scroll either.
 *
 * The first typed character in a text field that is partly under the footer scrolls it 8 px
 * above the footer, also after a click: then the field is clear, and the next characters move
 * nothing.
 */
export const keepFocusAboveFooter = (box: HTMLElement) => {
  const page = box.ownerDocument;
  let pointer = false;
  let release: ReturnType<typeof setTimeout> | undefined;
  // The last control of the box that got the focus, the footer and the close button included.
  let last: EventTarget | null = null;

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
  // A right or a middle press gives no click: its release, its menu or its `auxclick` ends the mark.
  const onPointerUp = (event: PointerEvent) => {
    if (event.button !== 0) onClick();
  };

  const scrollAboveFooter = (control: HTMLElement) => {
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
    // Up to a whole pixel, as the browser drops the fraction of `scrollTop`. The small margin
    // keeps a value such as 90.000001 of a scale at 90.
    box.scrollTop += Math.min(Math.ceil(hidden - 0.001), Math.floor(roomAbove));
  };

  const onFocusIn = (event: FocusEvent) => {
    const control = event.target;
    const back = control === last;
    last = control;
    if (pointer || back || !(control instanceof HTMLElement) || control === box) return;
    scrollAboveFooter(control);
  };

  const onInput = (event: Event) => {
    if (isTextField(event.target)) scrollAboveFooter(event.target);
  };

  box.addEventListener('focusin', onFocusIn);
  box.addEventListener('input', onInput);
  box.addEventListener('pointerdown', onPointerDown, true);
  page.addEventListener('click', onClick, true);
  page.addEventListener('pointerup', onPointerUp, true);
  page.addEventListener('contextmenu', onClick, true);
  page.addEventListener('auxclick', onClick, true);
  page.addEventListener('pointercancel', onPointerEnd, true);
  page.addEventListener('keydown', onPointerEnd, true);
  return () => {
    clearTimeout(release);
    box.removeEventListener('focusin', onFocusIn);
    box.removeEventListener('input', onInput);
    box.removeEventListener('pointerdown', onPointerDown, true);
    page.removeEventListener('click', onClick, true);
    page.removeEventListener('pointerup', onPointerUp, true);
    page.removeEventListener('contextmenu', onClick, true);
    page.removeEventListener('auxclick', onClick, true);
    page.removeEventListener('pointercancel', onPointerEnd, true);
    page.removeEventListener('keydown', onPointerEnd, true);
  };
};
