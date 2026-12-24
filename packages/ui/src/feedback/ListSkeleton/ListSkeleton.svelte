<script lang="ts">
  import { cn } from '../../utils/index.ts';
  import { t } from '../../i18n/lingui.adapter.svelte.ts';
  import Skeleton from '../../primitives/skeleton/skeleton.svelte';
  import { TABLE_FRAME_CLASS } from '../../primitives/table/table-frame.ts';
  import { createCompactContainer } from '../../state/compact-container.state.svelte.ts';
  import {
    CARD_LAYOUT_WIDTH_PX,
    DATA_TABLE_SKELETON_ROW_PX,
  } from '../../data-display/DataTable/data-table.ts';
  import { listSkeletonMessages } from './list-skeleton.messages.ts';

  interface Props {
    /** `table`: the frame, the header and the rows of a table, at the height of the real table. */
    variant?: 'list' | 'table';
    /** The number of rows to show. The table form shows 20 at most. */
    rows?: number;
    /** The height of one row of the real table, in px, with no gap. Table form only. */
    rowHeight?: number;
    /**
     * The table form in a narrow box (`cardsBelow`). `cards`: the cards of `DataTable`. `table`:
     * the frame and the rows, for a table that scrolls in a narrow box.
     */
    narrow?: 'cards' | 'table';
    /**
     * The width of its own box, in px, below which the table form is cards: the
     * `cardLayoutWidthOf` of the columns of the real table.
     */
    cardsBelow?: number;
    /**
     * The shape of one row: its height, its corners. Default: a list row. In the card form, those
     * of a card of the real list: `h-[142.5px] @min-[500px]:h-[120.5px]` when its height changes
     * with the width of the box. No effect in the table form.
     */
    rowClass?: string;
    /**
     * The layout of the rows, e.g. a grid of cards. Default: one column. In the card form, the
     * gap of the cards. No effect in the table form.
     */
    class?: string;
    /** A title bar first, in the place of the `FeatureHeader` of the page. */
    header?: boolean;
    /** Read by a screen reader in place of the rows. */
    label?: string;
  }

  let {
    variant = 'list',
    rows = 3,
    rowHeight = DATA_TABLE_SKELETON_ROW_PX,
    narrow = 'cards',
    cardsBelow = CARD_LAYOUT_WIDTH_PX,
    rowClass,
    class: className,
    header = false,
    label,
  }: Props = $props();

  /** A page of 100 rows fills the screen with 20: the skeleton does not draw the others. */
  const MAX_TABLE_ROWS = 20;
  const tableRowCount = $derived(Math.min(rows, MAX_TABLE_ROWS));

  // As `DataTable`: below this width of its own box, the table is a list of cards.
  const layout = createCompactContainer(() => cardsBelow);
</script>

{#snippet tableRows()}
  {#if layout.isCompact && narrow === 'cards'}
    <!-- The usual height, the gap and the corners of the cards of `DataTable`. -->
    <div class={cn('@container flex flex-col gap-2.5', className)}>
      {#each Array.from({ length: tableRowCount }) as _, index (index)}
        <Skeleton
          data-part="list-skeleton-card"
          class={cn('h-[136px] w-full rounded-2xl', rowClass)}
        />
      {/each}
    </div>
  {:else}
    <!-- No `in:enter`, as `TableFrame` has: the frame waits as the bars do (`.skeleton-frame`). -->
    <div data-part="list-skeleton-frame" class={cn(TABLE_FRAME_CLASS, 'skeleton-frame')}>
      <Skeleton class="mb-0.5 h-8 w-full rounded-[10px]" data-part="list-skeleton-header" />
      <div class="flex flex-col gap-0.5">
        {#each Array.from({ length: tableRowCount }) as _, index (index)}
          <div
            data-part="list-skeleton-row"
            class="flex items-center gap-4 rounded-[10px] px-4"
            style:height="{rowHeight}px"
          >
            <Skeleton class="h-4 w-48" />
            <Skeleton class="h-4 w-24 max-sm:hidden" />
            <Skeleton class="ml-auto h-4 w-16" />
          </div>
        {/each}
      </div>
    </div>
  {/if}
{/snippet}

<!-- The rows of a list that loads. The `Skeleton` waits before it shows: a fast load shows nothing. -->
<div
  {@attach variant === 'table' && narrow === 'cards' && layout.measure}
  data-slot="list-skeleton"
  data-variant={variant}
  class="flex w-full flex-col gap-4"
  role="status"
  aria-busy="true"
  aria-label={label ?? t(listSkeletonMessages.loading)}
>
  {#if header}
    <div class="flex items-center justify-between gap-4">
      <Skeleton class="h-10 w-56" />
      <Skeleton class="h-9 w-28" />
    </div>
  {/if}
  {#if variant === 'table'}
    {@render tableRows()}
  {:else}
    <div class={cn('flex flex-col gap-2', className)}>
      {#each Array.from({ length: rows }) as _, index (index)}
        <Skeleton class={rowClass ?? 'h-14 w-full'} />
      {/each}
    </div>
  {/if}
</div>
