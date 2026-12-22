/** The keys that move the focus: Tab, and the keys of a tab bar, a radio group or a menu. */
const NAVIGATION_KEYS = new Set([
  'Tab',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'PageUp',
  'PageDown',
]);

/** The names of the measures of one axis: a control goes through the same rule on each. */
const AXES = [
  {
    overflow: 'overflowX',
    start: 'left',
    end: 'right',
    border: 'clientLeft',
    client: 'clientWidth',
    content: 'scrollWidth',
    offset: 'scrollLeft',
    marginStart: 'scrollMarginLeft',
    marginEnd: 'scrollMarginRight',
    paddingStart: 'scrollPaddingLeft',
    paddingEnd: 'scrollPaddingRight',
  },
  {
    overflow: 'overflowY',
    start: 'top',
    end: 'bottom',
    border: 'clientTop',
    client: 'clientHeight',
    content: 'scrollHeight',
    offset: 'scrollTop',
    marginStart: 'scrollMarginTop',
    marginEnd: 'scrollMarginBottom',
    paddingStart: 'scrollPaddingTop',
    paddingEnd: 'scrollPaddingBottom',
  },
] as const;

type Axis = (typeof AXES)[number];

/** `auto` and a percent count as 0. */
const px = (value: string) => (/px$/.test(value) ? parseFloat(value) : 0);

const scrolls = (box: HTMLElement, style: CSSStyleDeclaration, axis: Axis) =>
  /auto|scroll/.test(style[axis.overflow]) && box[axis.client] + 1 < box[axis.content];

/** Moves `scroller` by the distance that is missing to show `control` and its scroll margin. */
const showWhole = (
  control: HTMLElement,
  scroller: HTMLElement,
  scrollerStyle: CSSStyleDeclaration,
  axis: Axis,
) => {
  const rect = control.getBoundingClientRect();
  const style = getComputedStyle(control);
  const start = rect[axis.start] - px(style[axis.marginStart]);
  const end = rect[axis.end] + px(style[axis.marginEnd]);

  const paddingBox = scroller.getBoundingClientRect()[axis.start] + scroller[axis.border];
  const roomStart = paddingBox + px(scrollerStyle[axis.paddingStart]);
  const roomEnd = paddingBox + scroller[axis.client] - px(scrollerStyle[axis.paddingEnd]);
  // Larger than the room: no offset shows it whole.
  if (end - start > roomEnd - roomStart) return;

  const before = roomStart - start;
  const after = end - roomEnd;
  // Up to a whole pixel, as the browser drops the fraction of a scroll offset. The small margin
  // keeps a value such as 90.000001 at 90.
  if (before > 0.5) scroller[axis.offset] -= Math.ceil(before - 0.001);
  else if (after > 0.5) scroller[axis.offset] += Math.ceil(after - 0.001);
};

const showInEachScroller = (control: HTMLElement) => {
  // The axes on which a sticky part holds the control in place in its nearest scroll container.
  const held = new Set<Axis>();
  let node = control;

  for (;;) {
    const style = getComputedStyle(node);
    if (style.position === 'fixed') return;
    if (style.position === 'sticky') {
      for (const axis of AXES) {
        if (style[axis.start] !== 'auto' || style[axis.end] !== 'auto') held.add(axis);
      }
    }

    const scroller = node.parentElement;
    if (!scroller || scroller === control.ownerDocument.body) return;
    const scrollerStyle = getComputedStyle(scroller);
    for (const axis of AXES) {
      if (!held.has(axis) && scrolls(scroller, scrollerStyle, axis)) {
        showWhole(control, scroller, scrollerStyle, axis);
      }
    }
    // A sticky part sticks in its nearest scroll container only, and moves with it in the next.
    // One axis is enough to read: when one of them clips or scrolls, a browser never computes the
    // other as `visible`.
    if (/auto|scroll|hidden/.test(scrollerStyle.overflowX)) held.clear();
    node = scroller;
  }
};

/**
 * On the document, one time for the application: when a navigation key gives the focus to a
 * control that a scroller cuts, the scroller moves until the control and its scroll margin (4 px
 * by default, the room of the focus ring) are whole in view. A browser does not do it: it scrolls
 * a control that is out of view, not one that is partly in view. Each scroller that cuts the
 * control moves, the innermost first, at once, by the smallest distance. The scroll padding of a
 * scroller counts.
 *
 * Only a focus that comes while Tab, an arrow key, Home, End or a Page key is down moves a
 * scroller: not `:focus-visible`, which also matches a text field after a click and a focus from
 * a script. A press of a pointer, the opening of a dialog and the focus back after a menu move
 * nothing.
 *
 * It never moves a box with `overflow: hidden` or `clip`, the scroller behind a `sticky` part (on
 * the axis where it sticks) or behind a `fixed` part, or an axis on which the control is larger
 * than the room.
 */
export const keepFocusInView = (root: Document | HTMLElement): (() => void) => {
  const page = root instanceof Document ? root : root.ownerDocument;
  const view = page.defaultView;
  // The navigation key that is down, or `null`.
  let held: string | null = null;

  const onKeyDown = (event: KeyboardEvent) => {
    if (NAVIGATION_KEYS.has(event.key)) held = event.key;
  };
  const onKeyUp = (event: KeyboardEvent) => {
    if (event.key === held) held = null;
  };
  const release = () => (held = null);
  // In the bubble phase: `keepFocusAboveFooter`, on the box of a dialog, runs first.
  const onFocusIn = (event: Event) => {
    if (held !== null && event.target instanceof HTMLElement) showInEachScroller(event.target);
  };

  root.addEventListener('focusin', onFocusIn);
  page.addEventListener('keydown', onKeyDown, true);
  page.addEventListener('keyup', onKeyUp, true);
  page.addEventListener('pointerdown', release, true);
  view?.addEventListener('blur', release);
  return () => {
    root.removeEventListener('focusin', onFocusIn);
    page.removeEventListener('keydown', onKeyDown, true);
    page.removeEventListener('keyup', onKeyUp, true);
    page.removeEventListener('pointerdown', release, true);
    view?.removeEventListener('blur', release);
  };
};
