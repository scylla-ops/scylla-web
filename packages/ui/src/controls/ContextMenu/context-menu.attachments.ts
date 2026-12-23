import {
  CLICK_WAIT_MS,
  KEY_ECHO_MS,
  elementAnchor,
  hasSelectedText,
  isField,
  isMenuKey,
  pointerAnchor,
  wantsNativeMenu,
  type Point,
  type Viewport,
} from './context-menu.ts';

export interface ContextMenuOpener {
  /** False when the menu has no item: the browser then shows its own menu. */
  canOpen: () => boolean;
  open: (anchor: Point, scope: HTMLElement) => void;
  /** The element that opens the menu, once found, then `null` when the attachment ends. */
  found?: (scope: HTMLElement | null) => void;
}

const viewportOf = (node: Element): Viewport => {
  const view = node.ownerDocument.defaultView;
  return { width: view?.innerWidth ?? 0, height: view?.innerHeight ?? 0 };
};

/**
 * Opens the menu on a right click, on Shift+F10 and on the Menu key, in the nearest ancestor that
 * matches `target`. The attachment goes on an element inside this ancestor.
 */
export const openContextMenu =
  (target: string, opener: ContextMenuOpener) =>
  (node: HTMLElement): (() => void) | void => {
    const scope = node.closest<HTMLElement>(target);
    if (!scope) return;
    let keyAt = Number.NEGATIVE_INFINITY;
    let selectedAtPress: boolean | undefined;

    const textSelected = () => hasSelectedText(scope, scope.ownerDocument.getSelection());

    // On macOS, the browser selects the word under the pointer before it sends `contextmenu`: only
    // a text selected before the press is a choice of the user.
    const onpointerdown = () => (selectedAtPress = textSelected());

    const oncontextmenu = (event: MouseEvent) => {
      const selected = selectedAtPress ?? textSelected();
      const selectedByPress = selectedAtPress === false && textSelected();
      selectedAtPress = undefined;
      if (event.defaultPrevented) return;
      // The browser can send its own event after the key that already opened the menu.
      if (event.timeStamp - keyAt < KEY_ECHO_MS) {
        event.preventDefault();
        return;
      }
      if (!opener.canOpen()) return;
      if (wantsNativeMenu(event.target, selected)) return;
      event.preventDefault();
      // Else the word stays selected, and the next right click finds a selected text.
      if (selectedByPress) scope.ownerDocument.getSelection()?.removeAllRanges();
      opener.open(pointerAnchor(event, viewportOf(scope)), scope);
    };

    const onkeydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !isMenuKey(event) || !opener.canOpen()) return;
      if (isField(event.target)) return;
      event.preventDefault();
      keyAt = event.timeStamp;
      opener.open(elementAnchor(scope.getBoundingClientRect(), viewportOf(scope)), scope);
    };

    scope.addEventListener('pointerdown', onpointerdown, true);
    scope.addEventListener('contextmenu', oncontextmenu);
    scope.addEventListener('keydown', onkeydown);
    opener.found?.(scope);
    return () => {
      scope.removeEventListener('pointerdown', onpointerdown, true);
      scope.removeEventListener('contextmenu', oncontextmenu);
      scope.removeEventListener('keydown', onkeydown);
      opener.found?.(null);
    };
  };

/** Lets an element with no `tabindex` take the focus one time. */
export const focusableOnce = (element: HTMLElement): HTMLElement => {
  if (!element.hasAttribute('tabindex')) {
    element.tabIndex = -1;
    element.addEventListener('blur', () => element.removeAttribute('tabindex'), { once: true });
  }
  return element;
};

/**
 * Keeps the rest of a press away from the page: its `mousedown` and its `click`. It ends with the
 * click, with the next press, or a moment after a release that gives no click (a drag).
 */
const swallowPress = (view: Window) => {
  let timer: number | undefined;

  const end = () => {
    view.clearTimeout(timer);
    view.removeEventListener('mousedown', stop, true);
    view.removeEventListener('click', onclick, true);
    view.removeEventListener('pointerup', onrelease, true);
    view.removeEventListener('pointercancel', end, true);
    view.removeEventListener('pointerdown', end, true);
  };
  // With no default action too: a field does not take the focus, a link does not open.
  const stop = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  const onclick = (event: Event) => {
    stop(event);
    end();
  };
  const onrelease = () => {
    view.clearTimeout(timer);
    timer = view.setTimeout(end, CLICK_WAIT_MS);
  };

  view.addEventListener('mousedown', stop, true);
  view.addEventListener('click', onclick, true);
  view.addEventListener('pointerup', onrelease, true);
  view.addEventListener('pointercancel', end, true);
  view.addEventListener('pointerdown', end, true);
};

const inMenu = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('[role="menu"]') !== null;

export interface OpenMenu {
  /** False while the menu plays its exit. */
  isOpen: () => boolean;
  close: () => void;
}

/**
 * Follows an open menu, from an element inside it: it lives while the menu is open. The element
 * that opened the menu keeps the look of an open menu, as a row with an open kebab menu does. The
 * menu closes when the page scrolls, when the window changes size, when the history moves, and on
 * a click or a right click outside.
 *
 * The page stays live under the menu, so that a right click opens the menu of another row at once.
 * Thus a press of the main button outside is stopped here: it closes the menu and does nothing
 * else, as under a kebab menu.
 */
export const followOpenMenu =
  (scope: HTMLElement | null, menu: OpenMenu) =>
  (node: HTMLElement): (() => void) => {
    const view = node.ownerDocument.defaultView;
    const { close } = menu;
    const onscroll = (event: Event) => {
      // A long menu scrolls in itself.
      if (!inMenu(event.target)) close();
    };
    const onpointerdown = (event: PointerEvent) => {
      if (event.button !== 0 || !menu.isOpen() || inMenu(event.target)) return;
      // Ctrl + click is a right click on macOS: the element reads its press.
      if (!event.ctrlKey) event.stopPropagation();
      if (view) swallowPress(view);
      close();
    };
    const oncontextmenu = (event: Event) => {
      if (!(event.target instanceof Node)) return;
      if (inMenu(event.target)) {
        event.preventDefault();
        return;
      }
      if (!scope?.contains(event.target)) close();
    };
    if (scope) scope.dataset.contextMenu = 'open';
    node.ownerDocument.addEventListener('contextmenu', oncontextmenu, true);
    view?.addEventListener('pointerdown', onpointerdown, true);
    view?.addEventListener('scroll', onscroll, { capture: true, passive: true });
    view?.addEventListener('resize', close);
    view?.addEventListener('popstate', close);
    return () => {
      if (scope) delete scope.dataset.contextMenu;
      node.ownerDocument.removeEventListener('contextmenu', oncontextmenu, true);
      view?.removeEventListener('pointerdown', onpointerdown, true);
      view?.removeEventListener('scroll', onscroll, { capture: true });
      view?.removeEventListener('resize', close);
      view?.removeEventListener('popstate', close);
    };
  };
