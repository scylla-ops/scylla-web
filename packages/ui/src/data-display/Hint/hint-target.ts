/** The element that a hint is about, with its text. */
export interface HintTarget {
  element: HTMLElement;
  text: string;
}

const HINT = '[data-hint]';
/** A focused control takes the hint of the row that holds it, not the one of the list around it. */
const ROW = 'li, tr, [role="row"], [role="option"], [role="menuitem"], [data-slot="widget"]';
const CUT = '.truncate, [class*="line-clamp-"]';
/** These have a panel of their own: two panels for one thing is one too many. */
const OWN_PANEL =
  '[data-slot="tooltip-trigger"], [data-slot="hover-card-trigger"], [data-tooltip-trigger]';
/** A tap on one of these is an action. */
export const PRESSABLE =
  'a, button, input, select, textarea, summary, label, [role="button"], [role="menuitem"], [role="option"], [role="tab"]';

const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** What the eye reads in the element: no text for a screen reader only. */
const visibleTextOf = (element: Element): string => {
  const copy = element.cloneNode(true) as Element;
  copy.querySelectorAll('.sr-only, title').forEach(node => node.remove());
  return oneLine(copy.textContent ?? '');
};

const overflows = (box: Element): boolean =>
  box.scrollWidth > box.clientWidth ||
  (box.matches('[class*="line-clamp-"]') && box.scrollHeight > box.clientHeight + 1);

/** An inline element has no size of its own: the box that cuts it is around it. */
export const isCut = (element: Element): boolean => {
  const box = element.closest(CUT);
  return (
    element.scrollWidth > element.clientWidth ||
    (!!box && overflows(box)) ||
    [...element.querySelectorAll(CUT)].some(overflows)
  );
};

/** The hint of this element, if it says more than the eye reads. An empty hint is the text itself. */
export const hintOf = (element: Element | null): HintTarget | null => {
  // The element can leave the page while the pointer waits on it: there is no place for the panel.
  if (!(element instanceof HTMLElement) || !element.isConnected) return null;
  const { hint } = element.dataset;
  if (hint === undefined) return null;
  const visible = visibleTextOf(element);
  const text = hint.trim() || visible;
  if (!text || (oneLine(text) === visible && !isCut(element))) return null;
  // A cut name with a hint of its own ("Open the job"): the name comes first.
  const hidesName = !oneLine(text).includes(visible) && element.matches(CUT) && isCut(element);
  return { element, text: hidesName ? `${visible}\n${text}` : text };
};

/** The nearest element with a hint, and none on a control with its own tooltip. */
export const hintedAt = (node: Element | null): Element | null => {
  const element = node?.closest(HINT) ?? null;
  const panel = node?.closest(OWN_PANEL);
  return panel && element?.contains(panel) ? null : element;
};

/** The hint of the focused element, of its row, or else of the first cut text inside it. */
export const hintOfFocus = (focused: Element): HintTarget | null => {
  if (focused.matches(OWN_PANEL)) return null;
  const around = focused.closest(HINT);
  const row = focused.closest(ROW);
  const own = around && (around === focused || !row || row.contains(around)) ? hintOf(around) : null;
  if (own) return own;
  for (const inside of focused.querySelectorAll(HINT)) {
    const hint = isCut(inside) ? hintOf(inside) : null;
    if (hint) return hint;
  }
  return null;
};
