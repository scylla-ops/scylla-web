<script lang="ts">
  import {
    PAGE_SIZE_OPTIONS,
    type AnyPaginationInfo,
    type PageSizeChoice,
    type PaginationInfo,
  } from '../../structs/pagination.struct.ts';
  import Pagination from './Pagination.svelte';

  interface Props {
    /** With no `totalCount` (a list by cursor), see `Pagination`. */
    paginationInfo: AnyPaginationInfo | undefined;
    onPageChange: (page: number) => void;
    /** Shows « Rows per page »: see `Pagination`. */
    pageSizeChoice?: PageSizeChoice;
    onPageSizeChange?: (choice: PageSizeChoice) => void;
  }

  let { paginationInfo, onPageChange, pageSizeChoice, onPageSizeChange }: Props = $props();

  /** Rendered, then hidden: the slot keeps its height when it is empty. */
  const RESERVED_SLOT: PaginationInfo = {
    totalCount: 0,
    page: 1,
    pageSize: 0,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  };

  // With the size picker, a list longer than the smallest size keeps its bar on one page:
  // a person who picked 100 can come back. With no total, the rows of the page tell it.
  const hasPicker = $derived(pageSizeChoice !== undefined && onPageSizeChange !== undefined);
  const isVisible = $derived.by(() => {
    if (paginationInfo === undefined) return false;
    if ('totalCount' in paginationInfo) {
      return (
        paginationInfo.totalPages > 1 ||
        (hasPicker && paginationInfo.totalCount > PAGE_SIZE_OPTIONS[0])
      );
    }
    return (
      paginationInfo.hasNext ||
      paginationInfo.hasPrevious ||
      (hasPicker && paginationInfo.itemCount > PAGE_SIZE_OPTIONS[0])
    );
  });
</script>

<!-- Always takes the bar's height: the area above is measured to decide how many rows fit. -->
<div data-slot="pagination-slot" class="shrink-0 pt-2" class:invisible={!isVisible}>
  <Pagination
    paginationInfo={paginationInfo ?? RESERVED_SLOT}
    {onPageChange}
    {pageSizeChoice}
    {onPageSizeChange}
  />
</div>
