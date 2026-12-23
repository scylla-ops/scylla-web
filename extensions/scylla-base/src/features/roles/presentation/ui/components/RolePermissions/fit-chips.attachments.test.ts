import { describe, expect, it, vi } from 'vitest';
import { fitChips, fitCount } from './fit-chips.attachments.ts';

describe('fitCount', () => {
  it('keeps every chip when they all fit, with no room for the pill', () => {
    expect(fitCount([100, 100, 100], 312, 6, 30)).toBe(3);
  });

  it('keeps the chips that fit beside the pill when some do not fit', () => {
    expect(fitCount([100, 100, 100, 100], 250, 6, 30)).toBe(2);
  });

  it('keeps no chip when the first one does not fit beside the pill', () => {
    expect(fitCount([300, 100], 250, 6, 30)).toBe(0);
  });
});

describe('fitChips', () => {
  const sized = (width: number, children: HTMLElement[] = []) => {
    const element = document.createElement('div');
    element.getBoundingClientRect = () => ({ width }) as DOMRect;
    element.append(...children);
    return element;
  };
  /** The count for a line of this width: chips of 100 px, a pill of 30 px, a padding of 4 px. */
  const countIn = (width: number) => {
    const measure = sized(
      0,
      [100, 100, 100, 100, 30].map(size => sized(size)),
    );
    measure.setAttribute('data-measure', '');
    const node = sized(width, [measure]);
    node.style.padding = '0px 4px';
    const onFit = vi.fn();
    const detach = fitChips(6, onFit)(node);
    detach?.();
    return onFit.mock.lastCall?.[0] as number;
  };

  it('does not count the padding of the line, the room of the ring, as room for the chips', () => {
    // Two chips, the pill and their gaps take 242 px.
    expect(countIn(250)).toBe(2);
    expect(countIn(249)).toBe(1);
  });
});
