// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import {
  KEYBOARD_INSET,
  VIEWPORT_MARGIN,
  VIEWPORT_MARGIN_BOTTOM,
  clampToViewport,
  elementAnchor,
  isMenuKey,
  isSubmenu,
  menuSections,
  pointerAnchor,
  type ContextMenuAction,
  type ContextMenuGroup,
} from './context-menu.ts';

const VIEWPORT = { width: 1280, height: 800 };

const action = (label: string, extra: Partial<ContextMenuAction> = {}): ContextMenuAction => ({
  label,
  onSelect: vi.fn(),
  ...extra,
});

const labelsOf = (groups: readonly ContextMenuGroup[]) =>
  menuSections(groups).map(section => section.items.map(item => item.label));

describe('menuSections', () => {
  it('leaves out the falsy items and the groups with no item', () => {
    const groups: ContextMenuGroup[] = [
      { items: [action('Run'), false, null, undefined, action('Edit')] },
      { items: [false] },
      { items: [action('Copy ID')] },
    ];

    expect(labelsOf(groups)).toEqual([['Run', 'Edit'], ['Copy ID']]);
  });

  it('puts the destructive actions last, in a section of their own', () => {
    const groups: ContextMenuGroup[] = [
      { items: [action('Open'), action('Delete', { variant: 'destructive' })] },
      { items: [action('Disable', { variant: 'destructive' }), action('Copy ID')] },
    ];

    expect(labelsOf(groups)).toEqual([['Open'], ['Copy ID'], ['Delete', 'Disable']]);
  });

  it('keeps the label of a group', () => {
    const sections = menuSections([{ label: 'Pipeline', items: [action('Run')] }]);

    expect(sections[0].label).toBe('Pipeline');
  });

  it('leaves out a submenu with no action', () => {
    const groups: ContextMenuGroup[] = [
      {
        items: [
          { label: 'Move to group', groups: [{ items: [false] }] },
          { label: 'Change role', groups: [{ items: [action('Admin'), null] }] },
        ],
      },
    ];

    const [section] = menuSections(groups);
    expect(section.items.map(item => item.label)).toEqual(['Change role']);
    const [submenu] = section.items;
    expect(isSubmenu(submenu) && submenu.groups[0].items).toHaveLength(1);
  });

  it('gives no section when no item is left', () => {
    expect(menuSections([{ items: [false] }, { items: [] }])).toEqual([]);
  });
});

describe('the anchor of the menu', () => {
  it('is the point of a right click', () => {
    expect(pointerAnchor({ clientX: 320, clientY: 240 }, VIEWPORT)).toEqual({ x: 320, y: 240 });
  });

  it('stays inside the viewport, with room for the shadow at the bottom', () => {
    expect(clampToViewport({ x: -20, y: 900 }, VIEWPORT)).toEqual({
      x: VIEWPORT_MARGIN,
      y: VIEWPORT.height - VIEWPORT_MARGIN_BOTTOM,
    });
    expect(clampToViewport({ x: 2000, y: -5 }, VIEWPORT)).toEqual({
      x: VIEWPORT.width - VIEWPORT_MARGIN,
      y: VIEWPORT_MARGIN,
    });
  });

  it('is under the start of the element for the keyboard', () => {
    const box = { left: 200, top: 100, width: 600, height: 48 };

    expect(elementAnchor(box, VIEWPORT)).toEqual({ x: 200 + KEYBOARD_INSET, y: 148 });
  });

  it('is at the middle of a narrow element', () => {
    const box = { left: 200, top: 100, width: 10, height: 20 };

    expect(elementAnchor(box, VIEWPORT).x).toBe(205);
  });

  it('is on the visible part of an element that goes out of the viewport', () => {
    const box = { left: -100, top: 760, width: 400, height: 120 };

    expect(elementAnchor(box, VIEWPORT)).toEqual({
      x: VIEWPORT_MARGIN,
      y: VIEWPORT.height - VIEWPORT_MARGIN_BOTTOM,
    });
  });
});

describe('isMenuKey', () => {
  it('is true for the Menu key and for Shift+F10', () => {
    expect(isMenuKey({ key: 'ContextMenu', shiftKey: false })).toBe(true);
    expect(isMenuKey({ key: 'F10', shiftKey: true })).toBe(true);
  });

  it('is false for F10 alone and for the other keys', () => {
    expect(isMenuKey({ key: 'F10', shiftKey: false })).toBe(false);
    expect(isMenuKey({ key: 'Enter', shiftKey: true })).toBe(false);
  });
});
