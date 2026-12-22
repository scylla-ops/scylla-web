// @vitest-environment node
import { describe, it, expect } from 'vitest';
import {
  buildGridTemplate,
  CARD_LAYOUT_WIDTH_PX,
  cardLayoutWidthOf,
  DATA_TABLE_SKELETON_ROW_PX,
  minTableWidthOf,
} from './data-table.ts';

describe('buildGridTemplate', () => {
  it('lets a column with no size absorb the leftover space, floored at its minSize', () => {
    expect(buildGridTemplate([{ minSize: 120 }])).toBe('minmax(120px, 1fr)');
  });

  it('lets a column with no minSize shrink to nothing', () => {
    expect(buildGridTemplate([{}])).toBe('minmax(0px, 1fr)');
  });

  it('keeps sized columns in px while at least one column is flexible', () => {
    expect(buildGridTemplate([{ size: 200, minSize: 80 }, {}])).toBe(
      'minmax(80px, 200px) minmax(0px, 1fr)',
    );
  });

  it('switches every track to fr once no column is flexible, so the table still fills its container', () => {
    expect(buildGridTemplate([{ size: 2, minSize: 80 }, { size: 1 }])).toBe(
      'minmax(80px, 2fr) minmax(0px, 1fr)',
    );
  });
});

describe('minTableWidthOf', () => {
  it('sums the declared minimums', () => {
    expect(minTableWidthOf([{ minSize: 120 }, { minSize: 80 }])).toBe(200);
  });

  it('is zero when no column declares one, which is what leaves min-width unset', () => {
    expect(minTableWidthOf([{}, {}])).toBe(0);
  });
});

describe('cardLayoutWidthOf', () => {
  it('is the width of a phone for a table whose columns fit there', () => {
    expect(cardLayoutWidthOf([{ minSize: 300 }, {}])).toBe(CARD_LAYOUT_WIDTH_PX);
  });

  it('is the minimum of a wider table and the 14 px of padding and border of its frame', () => {
    expect(cardLayoutWidthOf([{ minSize: 400 }, { minSize: 376 }])).toBe(790);
  });
});

describe('DATA_TABLE_SKELETON_ROW_PX', () => {
  it('is the row of the page size with no gap: a skeleton of the same height as the table', () => {
    expect(DATA_TABLE_SKELETON_ROW_PX).toBe(56);
  });
});
