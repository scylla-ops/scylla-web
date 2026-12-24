/** The parts that open over the page. A control in one of them goes away with it. */
const LAYER = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';
/** An open dialog keeps the focus in itself. */
const OPEN_DIALOG = '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]';
const HEADING = 'h1, h2, h3, h4, h5, h6, [role="heading"]';

type Focusable = HTMLElement | SVGElement;

/** A control that had the focus, and what was around it: a removed control has no parent to read. */
interface Place {
  control: Focusable;
  /** The nearest first, with no `body`. */
  ancestors: Element[];
  layer: Element | null;
}

const isFocusable = (node: EventTarget | null): node is Focusable =>
  node instanceof HTMLElement || node instanceof SVGElement;

const placeOf = (control: Focusable): Place => {
  const ancestors: Element[] = [];
  const { body } = control.ownerDocument;
  for (let node = control.parentElement; node && node !== body; node = node.parentElement) {
    ancestors.push(node);
  }
  return { control, ancestors, layer: control.closest(LAYER) };
};

const isShown = (element: Element) =>
  element.closest('[inert], [aria-hidden="true"]') === null &&
  // jsdom has no layout, thus no `checkVisibility`.
  (typeof element.checkVisibility !== 'function' || element.checkVisibility());

const firstShown = (root: Element, selector: string) =>
  [...root.querySelectorAll<HTMLElement>(selector)].find(isShown);

/** Gives the focus to `target`, also when it is not a control: then only until the focus leaves. */
const focusOn = (target: Focusable) => {
  target.focus({ preventScroll: true });
  if (target.ownerDocument.activeElement === target || target.hasAttribute('tabindex')) return;
  target.setAttribute('tabindex', '-1');
  target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
  target.focus({ preventScroll: true });
};

/**
 * On the document, one time for the application: when the control that has the focus goes away (a
 * "Try again" that worked, a deleted row, the last "Show 10 more"), the focus goes to a near place.
 * A browser gives it to `body`: the next Tab starts at the top of the page, and a screen reader says
 * nothing.
 *
 * The place is in the nearest part around the control that is still in the page: its first
 * `[data-focus-home]`, else its first heading, else the part itself. A control of a dialog or a menu
 * goes away with it: the focus goes back to the last control of the page, or to the place of that
 * control when it went away too.
 *
 * It waits one frame, and a component that places the focus itself wins. It does nothing while a
 * dialog is open (its trap holds the focus), after a press on an empty part, or when the page
 * itself changes.
 */
export const keepFocusInPage = (root: Document): (() => void) => {
  const view = root.defaultView ?? window;
  /** The last control that had the focus, and the last one out of a layer. */
  let last: Place | null = null;
  let inPage: Place | null = null;
  let frame = 0;

  const forget = () => {
    last = null;
    inPage = null;
  };

  const isLost = () =>
    last !== null &&
    (root.activeElement === null || root.activeElement === root.body) &&
    !last.control.isConnected;

  const restore = () => {
    frame = 0;
    if (!isLost() || last === null || root.querySelector(OPEN_DIALOG)) return;

    const layerIsOpen =
      last.layer?.isConnected && last.layer.getAttribute('data-state') !== 'closed';
    const place = last.layer && !layerIsOpen ? inPage : last;
    if (place?.control.isConnected) {
      place.control.focus({ preventScroll: true });
      if (root.activeElement === place.control) return;
    }

    // The page itself changed: the router owns the focus.
    if (place?.ancestors.some(node => node.localName === 'main' && !node.isConnected)) {
      forget();
      return;
    }

    const near = place?.ancestors.find(node => node.isConnected && isShown(node));
    const main = root.querySelector('main');
    const target = near
      ? (firstShown(near, '[data-focus-home]') ?? firstShown(near, HEADING) ?? near)
      : main && firstShown(main, 'h1');
    if (target) focusOn(target as HTMLElement);
  };

  // The cheap test runs for each change of the page, also for a job log that streams.
  const observer = new MutationObserver(() => {
    if (frame === 0 && isLost()) frame = view.requestAnimationFrame(restore);
  });

  const onFocusIn = (event: FocusEvent) => {
    if (!isFocusable(event.target)) return;
    last = placeOf(event.target);
    if (!last.layer) inPage = last;
  };

  // A press on an empty part takes the focus off a control that stays. When that control goes away
  // later, the person is elsewhere.
  const onPointerDown = () => {
    view.setTimeout(() => {
      const nothing = root.activeElement === null || root.activeElement === root.body;
      if (nothing && last?.control.isConnected && !last.layer) forget();
    });
  };

  root.addEventListener('focusin', onFocusIn);
  root.addEventListener('pointerdown', onPointerDown, true);
  observer.observe(root, { childList: true, subtree: true });
  return () => {
    root.removeEventListener('focusin', onFocusIn);
    root.removeEventListener('pointerdown', onPointerDown, true);
    observer.disconnect();
    view.cancelAnimationFrame(frame);
  };
};
