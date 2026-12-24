import { hintedAt, hintOf, hintOfFocus, PRESSABLE, type HintTarget } from './hint-target.ts';

const POINTER_DELAY_MS = 300;
/** An item of a menu or a popover, or the control that has its menu, popover or dialog open. */
const IN_OPEN_LAYER =
  '[role="menu"], [role="listbox"], [data-slot="popover-content"], [aria-expanded="true"][aria-haspopup]';
/** A longer press is for the context menu. */
const TAP_MS = 500;
const TAP_MOVE_PX = 10;

const elementOf = (event: Event): Element | null =>
  event.target instanceof Element ? event.target : null;

/** One hint for the whole app: it follows the pointer, the keyboard focus and a tap. */
export class HintHostState {
  public open = $state(false);
  /** Stays after the close: the panel keeps its text and its place while it goes away. */
  public target = $state.raw<HintTarget | null>(null);

  private timer: ReturnType<typeof setTimeout> | undefined;
  /** The hint that the pointer is on, open or not yet. */
  private under: Element | null = null;
  /** The browser scrolls to the new focus in the next frame: this scroll does not close its hint. */
  private focusScrolls = false;
  private tap: { x: number; y: number; at: number; wasOpen: boolean } | null = null;

  constructor(private readonly panelId: string) {}

  close = (): void => {
    clearTimeout(this.timer);
    this.open = false;
  };

  private show(target: HintTarget | null): void {
    clearTimeout(this.timer);
    if (target) this.target = target;
    this.open = !!target;
  }

  private onPointerOver = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    const hint = hintedAt(elementOf(event));
    if (hint === this.under) return;
    this.under = hint;
    this.close();
    if (hint) this.timer = setTimeout(() => this.show(hintOf(hint)), POINTER_DELAY_MS);
  };

  private onPointerOut = (event: PointerEvent): void => {
    // A finger that lifts leaves the page too: its hint stays until the next tap.
    if (event.relatedTarget || event.pointerType === 'touch') return;
    this.under = null;
    this.close();
  };

  private onPointerDown = (event: PointerEvent): void => {
    this.tap =
      event.pointerType === 'touch'
        ? { x: event.clientX, y: event.clientY, at: event.timeStamp, wasOpen: this.open }
        : null;
    this.close();
  };

  private onPointerUp = (event: PointerEvent): void => {
    const { tap } = this;
    this.tap = null;
    if (!tap || tap.wasOpen || event.timeStamp - tap.at > TAP_MS) return;
    if (Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > TAP_MOVE_PX) return;
    const node = elementOf(event);
    if (node && !node.closest(PRESSABLE)) this.show(hintOf(hintedAt(node)));
  };

  // The two focus events come in the middle of a render when it moves the focus or removes the
  // focused element: Svelte refuses a write there. A microtask later, in the same order, it can.
  private onFocusOut = (): void => queueMicrotask(this.close);

  private onFocusIn = (event: FocusEvent): void =>
    queueMicrotask(() => {
      const focused = elementOf(event);
      if (!focused?.matches(':focus-visible')) return;
      this.show(hintOfFocus(focused));
      this.focusScrolls = true;
      requestAnimationFrame(() => (this.focusScrolls = false));
    });

  /** Only a scroll that moves the element: the log of a job scrolls by itself, beside it. */
  private onScroll = (event: Event): void => {
    const element = this.open ? this.target?.element : this.under;
    const scroller = event.target instanceof Node ? event.target : document;
    if (!this.focusScrolls && element && scroller.contains(element)) this.close();
  };

  /**
   * The hint goes first: the dialog under it stays for the next Escape. A menu that is open takes
   * the same Escape: its first item has the focus, and thus its hint, with no action of the person.
   */
  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || !this.open) return;
    if (this.target?.element.closest(IN_OPEN_LAYER)) return this.close();
    event.preventDefault();
    event.stopImmediatePropagation();
    this.close();
  };

  /** One set of listeners, on the window: before the ones of a dialog or a menu. */
  listen = (): (() => void) => {
    const stop = new AbortController();
    const options = { capture: true, passive: true, signal: stop.signal };
    window.addEventListener('pointerover', this.onPointerOver, options);
    window.addEventListener('pointerout', this.onPointerOut, options);
    window.addEventListener('pointerdown', this.onPointerDown, options);
    window.addEventListener('pointerup', this.onPointerUp, options);
    window.addEventListener('focusin', this.onFocusIn, options);
    window.addEventListener('focusout', this.onFocusOut, options);
    window.addEventListener('scroll', this.onScroll, options);
    window.addEventListener('blur', this.close, { signal: stop.signal });
    window.addEventListener('keydown', this.onKeyDown, { capture: true, signal: stop.signal });
    return () => {
      stop.abort();
      this.close();
    };
  };

  /** While it is open: a screen reader gets it, and it follows a text that changes or goes away. */
  follow = (): (() => void) | undefined => {
    if (!this.open || !this.target) return;
    const { element } = this.target;
    const described = !element.hasAttribute('aria-describedby');
    if (described) element.setAttribute('aria-describedby', this.panelId);
    const observer = new MutationObserver(() => {
      const next = element.isConnected ? hintOf(element) : null;
      if (!next) this.close();
      else if (next.text !== this.target?.text) this.target = next;
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-hint'],
    });
    return () => {
      observer.disconnect();
      if (described) element.removeAttribute('aria-describedby');
    };
  };
}
