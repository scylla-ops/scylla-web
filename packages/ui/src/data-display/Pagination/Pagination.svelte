<script lang="ts">
  import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
  import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
  import {
    Pagination as PaginationRoot,
    PaginationContent,
    PaginationItem,
    PaginationLink,
  } from '../../primitives/index.ts';
  import { paginationMessages as navMessages } from '../../primitives/pagination/pagination.messages.ts';
  import type { AnyPaginationInfo, PageSizeChoice } from '../../structs/pagination.struct.ts';
  import { cn } from '../../utils/index.ts';
  import { t } from '../../i18n/lingui.adapter.svelte.ts';
  import { paginationMessages } from './pagination.messages.ts';
  import PageSizeSelect from './PageSizeSelect.svelte';
  import { paginationReserve } from './pagination.reserve.ts';

  interface Props {
    /** With no `totalCount` (a list by cursor), the bar shows the range and the page only. */
    paginationInfo: AnyPaginationInfo;
    onPageChange: (page: number) => void;
    /** Shows « Rows per page » next to the range. In a narrow bar, the picker shows with no label. */
    pageSizeChoice?: PageSizeChoice;
    onPageSizeChange?: (choice: PageSizeChoice) => void;
    class?: string;
  }

  let {
    paginationInfo,
    onPageChange,
    pageSizeChoice,
    onPageSizeChange,
    class: className,
  }: Props = $props();

  const total = $derived('totalCount' in paginationInfo ? paginationInfo : null);
  const start = $derived((paginationInfo.page - 1) * paginationInfo.pageSize + 1);
  const end = $derived(
    'totalCount' in paginationInfo
      ? Math.min(paginationInfo.page * paginationInfo.pageSize, paginationInfo.totalCount)
      : start + paginationInfo.itemCount - 1,
  );
  /** In a bar under 20 rem: with no total, which the number of pages tells. */
  const short = (first: number, last: number) => (last >= first ? `${first}–${last}` : '');
  const reserve = $derived(paginationReserve(paginationInfo));
  const reservedRange = $derived(
    total
      ? t(paginationMessages.range(reserve.start, reserve.end, total.totalCount))
      : short(reserve.start, reserve.end),
  );
  const rangeText = $derived.by(() => {
    if (total) return t(paginationMessages.range(start, end, total.totalCount));
    return short(start, end);
  });
  const pageText = $derived(total ? `${total.page} / ${total.totalPages}` : `${paginationInfo.page}`);
  const reservedPage = $derived(total ? `${reserve.page} / ${reserve.page}` : `${reserve.page}`);
</script>

{#snippet range(full: string, narrow: string)}
  {#if full === narrow}
    {full}
  {:else}
    <span class="@max-xs:hidden">{full}</span><span class="hidden @max-xs:inline">{narrow}</span>
  {/if}
{/snippet}

<!--
  Under the table, not in it: the range and the page size on the left, the pages on the right.
  A container: the label of the page size reads the width of the bar, not of the window. Its
  parent gives the width, because a container does not take one from its content.
-->
<div
  data-part="pagination-bar"
  class={cn(
    '@container flex items-center justify-between gap-1 px-4 text-xs text-muted-foreground',
    className,
  )}
>
  <div class="flex items-center gap-1 @xs:mr-3 @xs:gap-4">
    <!-- The widest range, invisible, in the same cell: the picker after it does not move. -->
    <p data-part="pagination-range" class="grid whitespace-nowrap tabular-nums">
      <!-- On the widest page, the text itself holds the width: no copy. -->
      {#if reservedRange !== rangeText}
        <span data-part="pagination-range-reserve" class="invisible col-start-1 row-start-1" aria-hidden="true">
          {@render range(reservedRange, short(reserve.start, reserve.end))}
        </span>
      {/if}
      <span data-part="pagination-range-text" class="col-start-1 row-start-1">
        {@render range(rangeText, short(start, end))}
      </span>
    </p>
    {#if pageSizeChoice !== undefined && onPageSizeChange}
      <PageSizeSelect value={pageSizeChoice} onChange={onPageSizeChange} />
    {/if}
  </div>

  <PaginationRoot class="mx-0 w-auto justify-end">
    <PaginationContent>
      <PaginationItem>
        <PaginationLink
          aria-label={t(navMessages.goToPrevious)}
          size="icon-sm"
          disabled={!paginationInfo.hasPrevious}
          onclick={() => onPageChange(paginationInfo.page - 1)}
        >
          <ChevronLeftIcon />
        </PaginationLink>
      </PaginationItem>

      <PaginationItem>
        <span class="sr-only">
          {total
            ? t(paginationMessages.pageOf(total.page, total.totalPages))
            : t(paginationMessages.page(paginationInfo.page))}
        </span>
        <!-- The widest page, invisible, in the same cell: "previous" does not move. -->
        <span
          data-part="pagination-page"
          aria-hidden="true"
          class="grid justify-items-center px-1 font-mono font-medium whitespace-nowrap text-foreground"
        >
          {#if reservedPage !== pageText}
            <span data-part="pagination-page-reserve" class="invisible col-start-1 row-start-1">
              {reservedPage}
            </span>
          {/if}
          <span class="col-start-1 row-start-1">{pageText}</span>
        </span>
      </PaginationItem>

      <PaginationItem>
        <PaginationLink
          aria-label={t(navMessages.goToNext)}
          size="icon-sm"
          disabled={!paginationInfo.hasNext}
          onclick={() => onPageChange(paginationInfo.page + 1)}
        >
          <ChevronRightIcon />
        </PaginationLink>
      </PaginationItem>
    </PaginationContent>
  </PaginationRoot>
</div>
