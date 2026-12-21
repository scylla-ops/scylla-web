import { describe, it, expect } from 'vitest';
import { paginationReserve } from './pagination.reserve.ts';

describe('paginationReserve', () => {
  it('takes the numbers of the last page of a list with a total', () => {
    expect(
      paginationReserve({
        totalCount: 54,
        page: 1,
        pageSize: 20,
        totalPages: 3,
        hasNext: true,
        hasPrevious: false,
      }),
    ).toEqual({ start: 41, end: 54, page: 3 });
  });

  it('keeps 3 digits for the rows and 2 for the page of a list with no total', () => {
    expect(
      paginationReserve({ page: 2, pageSize: 20, itemCount: 20, hasNext: true, hasPrevious: true }),
    ).toEqual({ start: 999, end: 999, page: 99 });
  });

  it('grows with the digits of a long list with no total', () => {
    expect(
      paginationReserve({ page: 120, pageSize: 50, itemCount: 50, hasNext: true, hasPrevious: true }),
    ).toEqual({ start: 9999, end: 9999, page: 999 });
  });
});
