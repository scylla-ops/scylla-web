import {
  KEY_ECHO_MS,
  elementAnchor,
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

    const oncontextmenu = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      // The browser can send its own event after the key that already opened the menu.
      if (event.timeStamp - keyAt < KEY_ECHO_MS) {
        event.preventDefault();
        return;
      }
      if (!opener.canOpen()) return;
      if (wantsNativeMenu(event.target, scope, scope.ownerDocument.getSelection())) return;
      event.preventDefault();
      opener.open(pointerAnchor(event, viewportOf(scope)), scope);
    };

    const onkeydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !isMenuKey(event) || !opener.canOpen()) return;
      if (wantsNativeMenu(event.target, scope, null)) return;
      event.preventDefault();
      keyAt = event.timeStamp;
      opener.open(elementAnchor(scope.getBoundingClientRect(), viewportOf(scope)), scope);
    };

    scope.addEventListener('contextmenu', oncontextmenu);
    scope.addEventListener('keydown', onkeydown);
    opener.found?.(scope);
    return () => {
      scope.removeEventListener('contextmenu', oncontextmenu);
      scope.removeEventListener('keydown', onkeydown);
      opener.found?.(null);
    };
  };

/**
 * Follows an open menu, from an element inside it: it lives while the menu is open. The element
 * that opened the menu keeps the look of an open menu, as a row with an open kebab menu does. The
 * menu closes when the page scrolls, when the window changes size, when the history moves, and on
 * a right click out of its element: bits-ui closes a menu on a click outside with the main button
 * only.
 */
export const followOpenMenu =
  (scope: HTMLElement | null, close: () => void) =>
  (node: HTMLElement): (() => void) => {
    const view = node.ownerDocument.defaultView;
    const onscroll = (event: Event) => {
      // A long menu scrolls in itself.
      if (event.target instanceof Element && event.target.closest('[role="menu"]')) return;
      close();
    };
    const oncontextmenu = (event: Event) => {
      if (!(event.target instanceof Node)) return;
      if (event.target instanceof Element && event.target.closest('[role="menu"]')) {
        event.preventDefault();
        return;
      }
      if (!scope?.contains(event.target)) close();
    };
    if (scope) scope.dataset.contextMenu = 'open';
    node.ownerDocument.addEventListener('contextmenu', oncontextmenu, true);
    view?.addEventListener('scroll', onscroll, { capture: true, passive: true });
    view?.addEventListener('resize', close);
    view?.addEventListener('popstate', close);
    return () => {
      if (scope) delete scope.dataset.contextMenu;
      node.ownerDocument.removeEventListener('contextmenu', oncontextmenu, true);
      view?.removeEventListener('scroll', onscroll, { capture: true });
      view?.removeEventListener('resize', close);
      view?.removeEventListener('popstate', close);
    };
  };
