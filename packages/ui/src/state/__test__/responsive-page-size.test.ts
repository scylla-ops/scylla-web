// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { computePageSize } from '../responsive-page-size.ts';

describe('computePageSize', () => {
  it('fits as many rows as the room left under the header allows', () => {
    expect(computePageSize(640, 60, 40)).toBe(10);
    expect(computePageSize(1240, 60, 40)).toBe(20);
  });

  it('shows the rows that fit in a short window, down to one, so the list never scrolls', () => {
    expect(computePageSize(340, 60, 40)).toBe(5);
    expect(computePageSize(280, 60, 40)).toBe(4);
    expect(computePageSize(50, 60, 40)).toBe(1);
  });

  it('keeps a default size for a box with no layout yet', () => {
    expect(computePageSize(0, 60, 40)).toBe(5);
    expect(computePageSize(-500, 60, 40)).toBe(5);
  });

  it('never goes above the ceiling, however much room there is', () => {
    expect(computePageSize(100_000, 60, 40)).toBe(50);
  });

  it('falls back to the default row and header heights', () => {
    // 58px rows under a 48px frame: (700 - 48) / 58 -> 11
    expect(computePageSize(700)).toBe(11);
  });
});
