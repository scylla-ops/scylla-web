export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginationInfo {
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

/**
 * A page of a list with no known total, as a list by cursor. `itemCount` is the count of the rows
 * on this page.
 */
export interface OpenPaginationInfo {
  page: number;
  pageSize: number;
  itemCount: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

/** `'totalCount' in info` tells the two forms apart. */
export type AnyPaginationInfo = PaginationInfo | OpenPaginationInfo;

export const DEFAULT_PAGE_SIZE = 10;

/** The sizes that a person can pick under a list. */
export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

/** A size that a person picked, or `auto`: the rows that fit in the height of the list. */
export type PageSizeChoice = 'auto' | number;

/** A stored value of a choice, or `null` when it is not one of `PAGE_SIZE_OPTIONS` nor `auto`. */
export const decodePageSizeChoice = (value: unknown): PageSizeChoice | null => {
  if (value === 'auto') return value;
  return PAGE_SIZE_OPTIONS.includes(value as (typeof PAGE_SIZE_OPTIONS)[number])
    ? (value as number)
    : null;
};
