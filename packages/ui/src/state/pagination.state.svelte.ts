import type { Attachment } from 'svelte/attachments';
import {
  DEFAULT_PAGE_SIZE,
  type PageSizeChoice,
  type PaginationInfo,
  type PaginationParams,
} from '../structs/pagination.struct.ts';
import { createMeasuredHeight } from './measured-height.state.svelte.ts';
import { createMeasuredRowHeight } from './measured-row-height.state.svelte.ts';
import { UNMEASURED_PAGE_SIZE, computePageSize } from './responsive-page-size.ts';

export interface PaginationOptions {
  initialPage?: number;
  /** A size the user picked before: it wins over the measure until `setPageSize('auto')`. */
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
  /** The size the user picked, or `auto` when the page follows the measure. */
  readonly pageSizeChoice: PageSizeChoice;
  readonly paginationParams: PaginationParams;
  readonly paginationInfo: PaginationInfo | undefined;
  /** False while a responsive container is not measured yet. */
  readonly isPageSizeReady: boolean;
  setPage: (page: number) => void;
  /** Goes back to page 1. `auto` follows the measure again. */
  setPageSize: (size: PageSizeChoice) => void;
  updatePaginationInfo: (info: PaginationInfo | undefined) => void;
  measure: Attachment<HTMLElement>;
}

/**
 * Local page state merged with what the server reports. The page size is derived
 * from the measure; only a size the user picked is stored.
 *
 * The state is the index of the first row shown, not the page number: when the size
 * changes (the window grows or shrinks), the page derived from it still holds that row.
 * Until the first move, the initial page (a link) counts the size of the moment: a responsive
 * page has no size before its measure.
 */
export const createPagination = (options?: PaginationOptions): Pagination => {
  const isResponsive = options?.responsive ?? false;
  const initialPage = Math.max(1, options?.initialPage ?? 1);
  const measured = createMeasuredHeight();
  const measuredRow = createMeasuredRowHeight();

  let chosenPageSize = $state(options?.initialPageSize);
  let movedFirstRow = $state<number | null>(null);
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

  const firstRow = $derived(movedFirstRow ?? (initialPage - 1) * pageSize);
  const page = $derived(Math.floor(firstRow / pageSize) + 1);

  const goTo = (target: number) => {
    movedFirstRow = (Math.max(1, target) - 1) * pageSize;
  };

  return {
    get page() {
      return page;
    },
    get pageSize() {
      return pageSize;
    },
    get pageSizeChoice() {
      return chosenPageSize ?? 'auto';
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
      return chosenPageSize !== undefined || !isResponsive || measuredPageSize !== null;
    },

    setPage: goTo,

    setPageSize: (choice: PageSizeChoice) => {
      chosenPageSize = choice === 'auto' ? undefined : Math.min(100, Math.max(1, choice));
      movedFirstRow = 0;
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
