import type { Attachment } from 'svelte/attachments';
import {
  DEFAULT_PAGE_SIZE,
  type PaginationInfo,
  type PaginationParams,
} from '../structs/pagination.struct.ts';
import { createMeasuredHeight } from './measured-height.state.svelte.ts';
import { createMeasuredRowHeight } from './measured-row-height.state.svelte.ts';
import { UNMEASURED_PAGE_SIZE, computePageSize } from './responsive-page-size.ts';

export interface PaginationOptions {
  initialPage?: number;
  initialPageSize?: number;
  /** Sizes the page to the container that `measure` is on. */
  responsive?: boolean;
  /** The step of a row until a row of the table is on screen: then the rows give it. */
  rowHeight?: number;
  headerHeight?: number;
}

export interface Pagination {
  readonly page: number;
  readonly pageSize: number;
  readonly paginationParams: PaginationParams;
  readonly paginationInfo: PaginationInfo | undefined;
  /** False while a responsive container is not measured yet. */
  readonly isPageSizeReady: boolean;
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
  updatePaginationInfo: (info: PaginationInfo | undefined) => void;
  measure: Attachment<HTMLElement>;
}

/**
 * Local page state merged with what the server reports. The page size is derived
 * from the measure; only a size the user picked is stored.
 *
 * The state is the index of the first row shown, not the page number: when the size
 * changes (the window grows or shrinks), the page derived from it still holds that row.
 */
export const createPagination = (options?: PaginationOptions): Pagination => {
  const isResponsive = (options?.responsive ?? false) && options?.initialPageSize === undefined;
  const measured = createMeasuredHeight();
  const measuredRow = createMeasuredRowHeight();

  let chosenPageSize = $state(options?.initialPageSize);
  // A responsive page has no size yet: the initial page counts the default size.
  let firstRow = $state(
    (Math.max(1, options?.initialPage ?? 1) - 1) * (options?.initialPageSize ?? DEFAULT_PAGE_SIZE),
  );
  let serverInfo = $state<PaginationInfo | undefined>(undefined);

  const measuredPageSize = $derived(
    measured.height === null
      ? null
      : computePageSize(
          measured.height,
          measuredRow.height ?? options?.rowHeight,
          options?.headerHeight,
        ),
  );

  const pageSize = $derived.by(() => {
    if (chosenPageSize !== undefined) return chosenPageSize;
    if (!isResponsive) return DEFAULT_PAGE_SIZE;
    return measuredPageSize ?? UNMEASURED_PAGE_SIZE;
  });

  const page = $derived(Math.floor(firstRow / pageSize) + 1);

  const goTo = (target: number) => {
    firstRow = (Math.max(1, target) - 1) * pageSize;
  };

  return {
    get page() {
      return page;
    },
    get pageSize() {
      return pageSize;
    },
    get paginationParams() {
      return { page, pageSize };
    },
    get paginationInfo() {
      if (!serverInfo) return undefined;
      return {
        totalCount: serverInfo.totalCount,
        totalPages: serverInfo.totalPages,
        page,
        pageSize,
        hasNext: page < serverInfo.totalPages,
        hasPrevious: page > 1,
      };
    },
    get isPageSizeReady() {
      return !isResponsive || measuredPageSize !== null;
    },

    setPage: goTo,

    setPageSize: (newSize: number) => {
      chosenPageSize = Math.min(100, Math.max(1, newSize));
      firstRow = 0;
    },

    updatePaginationInfo: (info: PaginationInfo | undefined) => {
      serverInfo = info;
      // The current page can disappear (last item deleted): fall back to the last page.
      if (info && info.totalPages > 0 && page > info.totalPages) goTo(info.totalPages);
    },

    measure: node => {
      const stopHeight = measured.measure(node);
      const stopRows = measuredRow.measure(node);
      return () => {
        stopHeight?.();
        stopRows?.();
      };
    },
  };
};
