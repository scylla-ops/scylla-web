import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { scrollRow } from '../scroll-row.attachments.ts';

const ROW_PX = 200;
const ITEM_PX = 100;

let resized: () => void;
let stop: (() => void) | void;

const size = (element: HTMLElement, values: Record<string, number>) => {
  for (const [name, value] of Object.entries(values)) {
    Object.defineProperty(element, name, { configurable: true, value });
  }
};

/** A row of 200 px with items of 100 px, one of them selected. */
const mount = (count: number, selected: number) => {
  const row = document.createElement('div');
  for (let index = 0; index < count; index += 1) {
    const item = document.createElement('button');
    item.dataset.state = index === selected ? 'active' : 'inactive';
    size(item, { offsetLeft: index * ITEM_PX, offsetWidth: ITEM_PX });
    row.append(item);
  }
  size(row, { clientWidth: ROW_PX, scrollWidth: count * ITEM_PX });
  row.scrollTo = vi.fn(({ left }: ScrollToOptions) => {
    row.scrollLeft = Math.min(left!, count * ITEM_PX - ROW_PX);
    row.dispatchEvent(new Event('scroll'));
  }) as never;
  document.body.append(row);
  stop = scrollRow(row);
  resized();
  return row;
};

const select = (row: HTMLElement, index: number) => {
  [...row.children].forEach((item, at) => {
    (item as HTMLElement).dataset.state = at === index ? 'active' : 'inactive';
  });
  return new Promise(resolve => setTimeout(resolve));
};

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resized = callback;
      }
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
});

afterEach(() => {
  stop?.();
  document.body.replaceChildren();
});

describe('scrollRow', () => {
  it('marks no side and moves nothing when all the items fit', async () => {
    const row = mount(2, 0);
    await select(row, 1);

    expect(row).not.toHaveAttribute('data-more');
    expect(row.scrollTo).not.toHaveBeenCalled();
  });

  it('marks the sides with more, as the row scrolls', () => {
    const row = mount(4, 0);
    expect(row).toHaveAttribute('data-more', 'end');

    row.scrollTo({ left: 80 });
    expect(row).toHaveAttribute('data-more', 'both');

    row.scrollTo({ left: 200 });
    expect(row).toHaveAttribute('data-more', 'start');
  });

  it('shows the selected item from the start, with no motion', () => {
    const row = mount(4, 2);

    expect(row.scrollTo).toHaveBeenCalledExactlyOnceWith({ left: 120, behavior: 'instant' });
  });

  it('scrolls to an item that is selected out of view, past the fade of the side', async () => {
    const row = mount(4, 0);

    await select(row, 1);
    expect(row.scrollLeft).toBe(20);
    await select(row, 3);
    expect(row.scrollLeft).toBe(200);
    await select(row, 0);
    expect(row.scrollLeft).toBe(0);
    expect(row.scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'smooth' });
  });

  it('leaves the row where the person scrolled it while the selection stays', async () => {
    const row = mount(4, 0);
    row.scrollTo({ left: 200 });

    await select(row, 0);

    expect(row.scrollLeft).toBe(200);
  });
});
