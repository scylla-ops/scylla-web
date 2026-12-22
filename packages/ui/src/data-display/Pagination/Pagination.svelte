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

  interface Props {
    /** With no `totalCount` (a list by cursor), the bar shows the range and the page only. */
    paginationInfo: AnyPaginationInfo;
    onPageChange: (page: number) => void;
    /** Shows « Rows per page » next to the range. */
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
</script>

<!-- Under the table, not in it: the range and the page size on the left, the pages on the right. -->
<div class={cn('flex items-center justify-between gap-4 px-4 text-xs text-muted-foreground', className)}>
  <div class="flex items-center gap-4">
    <p>
      {#if total}
        {t(paginationMessages.range(start, end, total.totalCount))}
      {:else if end >= start}
        {start}–{end}
      {/if}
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
          onclick={() => paginationInfo.hasPrevious && onPageChange(paginationInfo.page - 1)}
          class={paginationInfo.hasPrevious ? 'cursor-pointer' : 'pointer-events-none opacity-50'}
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
        <span aria-hidden="true" class="px-1 font-mono font-medium text-foreground">
          {total ? `${total.page} / ${total.totalPages}` : paginationInfo.page}
        </span>
      </PaginationItem>

      <PaginationItem>
        <PaginationLink
          aria-label={t(navMessages.goToNext)}
          size="icon-sm"
          onclick={() => paginationInfo.hasNext && onPageChange(paginationInfo.page + 1)}
          class={paginationInfo.hasNext ? 'cursor-pointer' : 'pointer-events-none opacity-50'}
        >
          <ChevronRightIcon />
        </PaginationLink>
      </PaginationItem>
    </PaginationContent>
  </PaginationRoot>
</div>
