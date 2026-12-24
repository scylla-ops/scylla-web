import { describe, expect, it, vi } from 'vitest';
import { createFittingRows } from './fitting-rows.state.svelte.ts';

const ITEMS = ['a', 'b', 'c', 'd', 'e', 'f'];

/** A box of `height` px. */
const measured = (height: number, row: Parameters<typeof createFittingRows>[0]) => {
  const rows = createFittingRows(row);
  const box = document.createElement('div');
  vi.spyOn(box, 'clientHeight', 'get').mockReturnValue(height);
  rows.attach(box);
  return rows;
};

describe('createFittingRows', () => {
  const row = { height: 20, gap: 5 };

  it('shows each item when all fit, with no last line', () => {
    expect(measured(145, row).cut(ITEMS)).toEqual({ shown: ITEMS, more: 0 });
  });

  it('gives the place of the last row to the number of the others', () => {
    expect(measured(100, row).cut(ITEMS)).toEqual({ shown: ['a', 'b', 'c'], more: 3 });
  });

  it('keeps a row when the last line is lower than a row', () => {
    expect(measured(88, { ...row, more: 13 }).cut(ITEMS)).toEqual({
      shown: ['a', 'b', 'c'],
      more: 3,
    });
  });

  it('counts the last line in the most rows of a list', () => {
    expect(measured(500, row).cut(ITEMS, 4)).toEqual({ shown: ['a', 'b', 'c'], more: 3 });
  });

  it('tells the number of the others also under one row only', () => {
    expect(measured(50, row).cut(ITEMS)).toEqual({ shown: ['a'], more: 5 });
  });

  it('keeps the first row with room for one line only', () => {
    expect(measured(20, row).cut(ITEMS)).toEqual({ shown: ['a'], more: 0 });
  });
});
