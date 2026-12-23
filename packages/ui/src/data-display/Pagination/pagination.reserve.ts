import type { AnyPaginationInfo } from '../../structs/pagination.struct.ts';

/**
 * The widest numbers of the bar. An invisible copy of them keeps the width of the range and of
 * the page, thus "previous" and "next" do not move the page size picker or the buttons. The
 * figures are tabular: each digit has one width, and a number takes the width of its digits.
 */
export interface PaginationReserve {
  /** The first and the last row of the widest range. */
  start: number;
  end: number;
  /** The widest page number. */
  page: number;
}

/** A list with no known total keeps the room of 3 digits: below row 1000, nothing moves. */
const OPEN_DIGITS = 3;
/** And the room of 2 digits for its page number: below page 100, nothing moves. */
const OPEN_PAGE_DIGITS = 2;

const widest = (digits: number): number => Number('9'.repeat(digits));

export const paginationReserve = (info: AnyPaginationInfo): PaginationReserve => {
  if ('totalCount' in info) {
    // The last page has the largest numbers.
    const lastStart = Math.max(info.totalPages - 1, 0) * info.pageSize + 1;
    return { start: lastStart, end: info.totalCount, page: info.totalPages };
  }
  // With no total, the largest numbers are not known: keep the room of the current ones, and a
  // minimum.
  const start = (info.page - 1) * info.pageSize + 1;
  const end = start + info.itemCount - 1;
  const digits = Math.max(OPEN_DIGITS, String(end).length);
  return {
    start: widest(digits),
    end: widest(digits),
    page: widest(Math.max(OPEN_PAGE_DIGITS, String(info.page).length)),
  };
};
