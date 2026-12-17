<script lang="ts">
  import {
    PAGE_SIZE_OPTIONS,
    type PageSizeChoice,
    type PaginationInfo,
  } from '../../structs/pagination.struct.ts';
  import Pagination from './Pagination.svelte';

  interface Props {
    paginationInfo: PaginationInfo | undefined;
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
  // a person who picked 100 can come back.
  const hasPicker = $derived(pageSizeChoice !== undefined && onPageSizeChange !== undefined);
  const isVisible = $derived(
    paginationInfo !== undefined &&
      (paginationInfo.totalPages > 1 ||
        (hasPicker && paginationInfo.totalCount > PAGE_SIZE_OPTIONS[0])),
  );
</script>

<!-- Always takes the bar's height: the area above is measured to decide how many rows fit. -->
<div class="shrink-0 pt-2" class:invisible={!isVisible}>
  <Pagination
    paginationInfo={paginationInfo ?? RESERVED_SLOT}
    {onPageChange}
    {pageSizeChoice}
    {onPageSizeChange}
  />
</div>
