import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepFocusInView } from '../focus-in-view.attachments.ts';

/**
 * jsdom has no layout. Each box gets its place in the page with no scroll, and its rect follows
 * the scroll offsets of the boxes around it, as in a browser.
 */
interface Place {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  /** The size of the content of a scroller, when it is larger than its box. */
  content?: { width?: number; height?: number };
  style?: Partial<CSSStyleDeclaration>;
}

const DEFAULTS: Partial<CSSStyleDeclaration> = {
  position: 'static',
  overflowX: 'visible',
  overflowY: 'visible',
  left: 'auto',
  right: 'auto',
  top: 'auto',
  bottom: 'auto',
  scrollMarginLeft: '0px',
  scrollMarginRight: '0px',
  scrollMarginTop: '0px',
  scrollMarginBottom: '0px',
  scrollPaddingLeft: 'auto',
  scrollPaddingRight: 'auto',
  scrollPaddingTop: 'auto',
  scrollPaddingBottom: 'auto',
};

const styles = new Map<Element, Partial<CSSStyleDeclaration>>();

/** The base rule of `styles.css` for each control. */
const MARGIN: Partial<CSSStyleDeclaration> = {
  scrollMarginLeft: '4px',
  scrollMarginRight: '4px',
  scrollMarginTop: '4px',
  scrollMarginBottom: '4px',
};

const box = (parent: HTMLElement, place: Place, tag = 'div'): HTMLElement => {
  const { x = 0, y = 0, width = 100, height = 100, content = {}, style = {} } = place;
  const node = document.createElement(tag);
  parent.append(node);
  styles.set(node, { ...DEFAULTS, ...style });
  const measures = {
    clientWidth: width,
    clientHeight: height,
    scrollWidth: content.width ?? width,
    scrollHeight: content.height ?? height,
  };
  for (const [name, value] of Object.entries(measures)) {
    Object.defineProperty(node, name, { value });
  }
  node.getBoundingClientRect = () => {
    let left = x;
    let top = y;
    for (let around = node.parentElement; around; around = around.parentElement) {
      left -= around.scrollLeft;
      top -= around.scrollTop;
    }
    return new DOMRect(left, top, width, height);
  };
  return node;
};

const control = (parent: HTMLElement, place: Place) =>
  box(parent, { width: 100, height: 30, ...place, style: { ...MARGIN, ...place.style } }, 'button');

const ROW: Place = {
  width: 300,
  height: 40,
  content: { width: 1000 },
  style: { overflowX: 'auto', overflowY: 'auto' },
};
const COLUMN: Place = {
  width: 300,
  height: 200,
  content: { height: 1000 },
  style: { overflowX: 'auto', overflowY: 'auto' },
};

const key = (type: 'keydown' | 'keyup', name: string) =>
  document.body.dispatchEvent(new KeyboardEvent(type, { key: name, bubbles: true }));

/** The order of a browser: the key goes down, the focus moves, the key goes up. */
const focusWith = (name: string, target: HTMLElement) => {
  key('keydown', name);
  target.focus();
  key('keyup', name);
};

let stop: () => void;

beforeEach(() => {
  vi.spyOn(window, 'getComputedStyle').mockImplementation(
    element => (styles.get(element) ?? DEFAULTS) as CSSStyleDeclaration,
  );
  stop = keepFocusInView(document);
});

afterEach(() => {
  stop();
  document.body.replaceChildren();
  styles.clear();
  vi.restoreAllMocks();
});

describe('keepFocusInView', () => {
  it('shows a control that the right edge cuts, and 4 px after it', () => {
    const row = box(document.body, ROW);
    const chip = control(row, { x: 250, y: 5 });

    focusWith('Tab', chip);

    // The chip ends at 350, with 4 px of room, in a row of 300 px.
    expect(row.scrollLeft).toBe(54);
    expect(row.scrollTop).toBe(0);
  });

  it('shows a control that the left edge cuts, and 4 px before it', () => {
    const row = box(document.body, ROW);
    const chip = control(row, { x: 250, y: 5 });
    row.scrollLeft = 300;

    focusWith('Tab', chip);

    expect(row.scrollLeft).toBe(246);
  });

  it('shows a control that the bottom or the top edge cuts', () => {
    const column = box(document.body, COLUMN);
    const field = control(column, { y: 190 });

    focusWith('ArrowDown', field);
    // It ends at 220, with 4 px of room, in a column of 200 px.
    expect(column.scrollTop).toBe(24);

    field.blur();
    column.scrollTop = 210;
    focusWith('ArrowUp', field);
    expect(column.scrollTop).toBe(186);
  });

  it('gives the room of the ring to a control that touches the edge', () => {
    const row = box(document.body, ROW);
    const chip = control(row, { x: 200, y: 5 });

    focusWith('Tab', chip);

    expect(row.scrollLeft).toBe(4);
  });

  it('does not move for a control that is whole in view', () => {
    const row = box(document.body, ROW);
    const chip = control(row, { x: 196, y: 5 });

    focusWith('Tab', chip);

    expect(row.scrollLeft).toBe(0);
  });

  it('moves up to a whole pixel, as the browser drops the fraction', () => {
    const row = box(document.body, ROW);
    const chip = control(row, { x: 250.4, y: 5 });

    focusWith('Tab', chip);

    expect(row.scrollLeft).toBe(55);
  });

  it('counts the borders of the scroller', () => {
    const row = box(document.body, ROW);
    Object.defineProperty(row, 'clientLeft', { value: 2 });
    const chip = control(row, { x: 250, y: 5 });

    focusWith('Tab', chip);

    expect(row.scrollLeft).toBe(52);
  });

  it('keeps a control clear of the scroll padding of the scroller', () => {
    const column = box(document.body, {
      ...COLUMN,
      style: { ...COLUMN.style, scrollPaddingTop: '40px', scrollPaddingBottom: '10%' },
    });
    const first = control(column, { y: 230 });
    const second = control(column, { y: 390 });
    column.scrollTop = 220;

    focusWith('Tab', first);
    expect(column.scrollTop).toBe(186);

    // A percent counts as 0: only the 4 px of room.
    focusWith('Tab', second);
    expect(column.scrollTop).toBe(224);
  });

  it('moves each scroller that cuts the control, the innermost first', () => {
    const page = box(document.body, COLUMN);
    const list = box(page, { ...COLUMN, y: 100, height: 150 });
    const row = control(list, { y: 270 });

    focusWith('Tab', row);

    // The list ends at 250: the row ends at 300, with 4 px of room.
    expect(list.scrollTop).toBe(54);
    // The row now ends at 246: the page, of 200 px, moves by what is still missing.
    expect(page.scrollTop).toBe(50);
  });

  it.each(['hidden', 'clip'])('does not move a box with overflow %s', overflow => {
    const column = box(document.body, COLUMN);
    const pane = box(column, {
      ...COLUMN,
      height: 150,
      style: { overflowX: overflow, overflowY: overflow },
    });
    const field = control(pane, { y: 190 });

    focusWith('Tab', field);

    expect(pane.scrollTop).toBe(0);
    expect(column.scrollTop).toBe(24);
  });

  describe('a control in a part that does not scroll with its scroller', () => {
    it('does not move the scroller behind a sticky part', () => {
      const column = box(document.body, COLUMN);
      const footer = box(column, { y: 190, style: { position: 'sticky', bottom: '0px' } });
      const button = control(footer, { y: 190 });

      focusWith('Tab', button);

      expect(column.scrollTop).toBe(0);
    });

    it('does not move the scroller behind a sticky control', () => {
      const column = box(document.body, COLUMN);
      const button = control(column, { y: 190, style: { position: 'sticky', bottom: '0px' } });

      focusWith('Tab', button);

      expect(column.scrollTop).toBe(0);
    });

    it('moves on the axis where the part does not stick', () => {
      const table = box(document.body, {
        ...ROW,
        height: 200,
        content: { width: 1000, height: 1000 },
      });
      const header = box(table, { width: 1000, style: { position: 'sticky', top: '0px' } });
      const sort = control(header, { x: 250, y: -10 });

      focusWith('Tab', sort);

      expect(table.scrollLeft).toBe(54);
      expect(table.scrollTop).toBe(0);
    });

    it('moves the next scroller: the part sticks in its nearest scroller only', () => {
      const page = box(document.body, COLUMN);
      const table = box(page, { ...COLUMN, y: 180 });
      const header = box(table, { y: 180, style: { position: 'sticky', top: '0px' } });
      const sort = control(header, { y: 185 });

      focusWith('Tab', sort);

      expect(table.scrollTop).toBe(0);
      expect(page.scrollTop).toBe(19);
    });

    it('moves a fixed dialog box, and not the page behind it', () => {
      const page = box(document.body, COLUMN);
      const dialog = box(page, {
        ...COLUMN,
        height: 150,
        style: { ...COLUMN.style, position: 'fixed' },
      });
      const field = control(dialog, { y: 190 });

      focusWith('Tab', field);

      expect(dialog.scrollTop).toBe(74);
      expect(page.scrollTop).toBe(0);
    });
  });

  it('does not move on an axis where the control is larger than the room', () => {
    const table = box(document.body, {
      ...ROW,
      height: 200,
      content: { width: 1000, height: 1000 },
    });
    const line = control(table, { width: 900, y: 190 });

    focusWith('Tab', line);

    expect(table.scrollLeft).toBe(0);
    expect(table.scrollTop).toBe(24);
  });

  describe('a focus that no navigation key gives', () => {
    const cutChip = () => {
      const row = box(document.body, ROW);
      return { row, chip: control(row, { x: 250, y: 5 }) };
    };

    it('does not move for a focus from a script', () => {
      const { row, chip } = cutChip();

      chip.focus();

      expect(row.scrollLeft).toBe(0);
    });

    it.each(['Enter', ' ', 'Escape', 'a'])('does not move while the key "%s" is down', name => {
      const { row, chip } = cutChip();

      focusWith(name, chip);

      expect(row.scrollLeft).toBe(0);
    });

    it('does not move for a press of a pointer, also with a key down', () => {
      const { row, chip } = cutChip();
      key('keydown', 'Tab');

      chip.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
      chip.focus();

      expect(row.scrollLeft).toBe(0);
    });

    it('does not move after the key goes up', () => {
      const { row, chip } = cutChip();
      key('keydown', 'Tab');
      key('keyup', 'Tab');

      chip.focus();

      expect(row.scrollLeft).toBe(0);
    });

    it('does not move for a key that went down before the window lost the focus', () => {
      const { row, chip } = cutChip();
      key('keydown', 'Tab');
      window.dispatchEvent(new Event('blur'));

      chip.focus();

      expect(row.scrollLeft).toBe(0);
    });

    it('moves again for Tab after a press', () => {
      const { row, chip } = cutChip();
      chip.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));

      focusWith('Tab', chip);

      expect(row.scrollLeft).toBe(54);
    });
  });

  it('keeps the mark when another key goes up', () => {
    const row = box(document.body, ROW);
    const chip = control(row, { x: 250, y: 5 });
    key('keydown', 'Tab');
    key('keyup', 'Shift');

    chip.focus();

    expect(row.scrollLeft).toBe(54);
  });

  it('stops after its cleanup', () => {
    const row = box(document.body, ROW);
    const chip = control(row, { x: 250, y: 5 });
    stop();

    focusWith('Tab', chip);

    expect(row.scrollLeft).toBe(0);
  });
});
