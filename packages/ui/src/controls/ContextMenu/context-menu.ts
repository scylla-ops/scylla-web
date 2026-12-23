import type { LucideIcon } from '../../icon.ts';

/** An action of a context menu. */
export interface ContextMenuAction {
  label: string;
  icon?: LucideIcon;
  /** The color of the icon: a color of the theme (`chart-2`) or `#RRGGBB`, as in `ColorGlyph`. */
  iconColor?: string;
  /** The key of the same action, as a hint at the end of the item. The menu does not bind it. */
  shortcut?: string;
  variant?: 'default' | 'destructive';
  disabled?: boolean;
  /** The current choice of a submenu: a check mark at the end of the item. */
  checked?: boolean;
  onSelect: (event: Event) => void;
}

/** An item that opens a submenu of actions, one level deep. */
export interface ContextMenuSubmenu {
  label: string;
  icon?: LucideIcon;
  /** The current value, before the chevron. */
  value?: string;
  disabled?: boolean;
  groups: readonly ContextMenuGroup<ContextMenuAction>[];
}

export type ContextMenuItem = ContextMenuAction | ContextMenuSubmenu;

/**
 * A group of items. A separator goes between two groups. A falsy item is left out, thus a
 * caller writes `canRun && { … }`.
 */
export interface ContextMenuGroup<TItem extends ContextMenuItem = ContextMenuItem> {
  label?: string;
  items: readonly (TItem | false | null | undefined)[];
}

/** A group with no falsy item, as the menu renders it. */
export interface ContextMenuSection<TItem extends ContextMenuItem = ContextMenuItem> {
  label?: string;
  items: TItem[];
}

export interface Point {
  x: number;
  y: number;
}

export interface Viewport {
  width: number;
  height: number;
}

/** What `elementAnchor` reads of an element: a `DOMRect` fits. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The elements that open the menu of a `ContextMenu` inside them, the nearest first. */
export const CONTEXT_MENU_TARGET =
  '[data-context-menu-target], [data-slot="table-row"], [data-part="data-table-row"]';

/** The space between the edge of the viewport and the point where a menu opens. */
export const VIEWPORT_MARGIN = 4;

/** The same space at the bottom: a menu that opens above the point has its shadow there. */
export const VIEWPORT_MARGIN_BOTTOM = 20;

/** How far from the start of an element a menu opens from the keyboard. */
export const KEYBOARD_INSET = 16;

/** How long after the key of the menu the browser can still send its own `contextmenu`. */
export const KEY_ECHO_MS = 500;

/** How long after the release of a pointer the browser can still send its `click`. */
export const CLICK_WAIT_MS = 500;

const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

export const isSubmenu = (item: ContextMenuItem): item is ContextMenuSubmenu => 'groups' in item;

const isDestructive = (item: ContextMenuItem): boolean =>
  !isSubmenu(item) && item.variant === 'destructive';

const present = <TItem extends ContextMenuItem>(
  items: ContextMenuGroup<TItem>['items'],
): TItem[] => items.filter((item): item is TItem => !!item);

/**
 * The sections that the menu renders: no falsy item, no empty group, no empty submenu. The
 * destructive actions go to a last section of their own, after a separator.
 */
export const menuSections = (
  groups: readonly ContextMenuGroup[],
): ContextMenuSection[] => {
  const sections = groups.map(group => ({
    label: group.label,
    items: present(group.items).flatMap((item): ContextMenuItem[] => {
      if (!isSubmenu(item)) return [item];
      const inner = menuSections(item.groups) as ContextMenuSection<ContextMenuAction>[];
      return inner.length > 0 ? [{ ...item, groups: inner }] : [];
    }),
  }));
  const kept = sections
    .map(section => ({ ...section, items: section.items.filter(item => !isDestructive(item)) }))
    .filter(section => section.items.length > 0);
  const destructive = sections.flatMap(section => section.items.filter(isDestructive));
  return destructive.length > 0 ? [...kept, { items: destructive }] : kept;
};

export const clampToViewport = (point: Point, viewport: Viewport): Point => ({
  x: Math.min(Math.max(point.x, VIEWPORT_MARGIN), Math.max(viewport.width - VIEWPORT_MARGIN, 0)),
  y: Math.min(
    Math.max(point.y, VIEWPORT_MARGIN),
    Math.max(viewport.height - VIEWPORT_MARGIN_BOTTOM, 0),
  ),
});

/** The point of a right click. */
export const pointerAnchor = (
  event: { clientX: number; clientY: number },
  viewport: Viewport,
): Point => clampToViewport({ x: event.clientX, y: event.clientY }, viewport);

/**
 * The point of a menu that the keyboard opens: under the element, near its start, on its part
 * that the viewport shows.
 */
export const elementAnchor = (box: Box, viewport: Viewport): Point =>
  clampToViewport(
    {
      x: box.left + Math.min(KEYBOARD_INSET, box.width / 2),
      y: Math.min(box.top + box.height, viewport.height),
    },
    viewport,
  );

/** Shift+F10 or the Menu key: the keys that open a context menu. */
export const isMenuKey = (event: Pick<KeyboardEvent, 'key' | 'shiftKey'>): boolean =>
  event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10');

/** The user edits this element: the browser keeps its menu there (copy, paste, spelling). */
export const isField = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest(EDITABLE) !== null;

/** The user selected a text in the element. */
export const hasSelectedText = (scope: Element, selection: Selection | null): boolean => {
  if (!selection || selection.isCollapsed || selection.toString().trim() === '') return false;
  return (
    (selection.anchorNode !== null && scope.contains(selection.anchorNode)) ||
    (selection.focusNode !== null && scope.contains(selection.focusNode))
  );
};

/**
 * On a right click, the browser keeps its own menu on a field, on a real link (open in a new tab,
 * copy the address) and on a text that the user selected before the click.
 */
export const wantsNativeMenu = (target: EventTarget | null, textSelected: boolean): boolean =>
  textSelected ||
  isField(target) ||
  (target instanceof Element && target.closest('a[href]') !== null);
