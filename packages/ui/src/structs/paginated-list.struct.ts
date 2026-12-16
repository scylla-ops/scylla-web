import type { PaginationInfo, PaginationParams } from './pagination.struct.ts';

export type PaginatedList<T> = {
  readonly items: T[];
  readonly pagination: PaginationInfo;
};

/** One page of a list held whole: a resize changes the page without a request. */
export const pageOf = <T>(
  items: readonly T[],
  { page, pageSize }: PaginationParams,
): PaginatedList<T> => {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    pagination: {
      totalCount: items.length,
      page,
      pageSize,
      totalPages,
      hasNext: page < totalPages,
      hasPrevious: page > 1,
    },
  };
};
