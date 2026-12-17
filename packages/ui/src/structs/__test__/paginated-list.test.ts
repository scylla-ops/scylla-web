// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { pageOf } from '../paginated-list.struct.ts';

const items = ['a', 'b', 'c', 'd', 'e'];

describe('pageOf', () => {
  it('cuts the asked page and counts the whole list', () => {
    expect(pageOf(items, { page: 2, pageSize: 2 })).toEqual({
      items: ['c', 'd'],
      pagination: {
        totalCount: 5,
        page: 2,
        pageSize: 2,
        totalPages: 3,
        hasNext: true,
        hasPrevious: true,
      },
    });
  });

  it('gives a short last page', () => {
    expect(pageOf(items, { page: 3, pageSize: 2 }).items).toEqual(['e']);
    expect(pageOf(items, { page: 3, pageSize: 2 }).pagination.hasNext).toBe(false);
  });

  it('has one page, empty, for an empty list', () => {
    expect(pageOf([], { page: 1, pageSize: 10 })).toMatchObject({
      items: [],
      pagination: { totalCount: 0, totalPages: 1, hasNext: false, hasPrevious: false },
    });
  });
});
