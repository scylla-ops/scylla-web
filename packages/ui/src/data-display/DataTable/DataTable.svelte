<script lang="ts" generics="TData extends RowData">
  import type { Snippet } from 'svelte';
  import { createTable, FlexRender } from '@tanstack/svelte-table';
  import type { Row, RowData } from '@tanstack/table-core';
  import SearchXIcon from '@lucide/svelte/icons/search-x';
  import {
    TableBody,
    TableCell,
    TableFrame,
    TableHead,
    TableHeader,
    TableRow,
  } from '../../primitives/index.ts';
  import { cn } from '../../utils/index.ts';
  import { t } from '../../i18n/lingui.adapter.svelte.ts';
  import { enter } from '../../motion/enter.ts';
  import { fold, unfold } from '../../motion/fold.ts';
  import { reflow } from '../../motion/reflow.ts';
  import EmptyState from '../../feedback/EmptyState/EmptyState.svelte';
  import { dataTableMessages } from './data-table.messages.ts';
  import { createCompactContainer } from '../../state/compact-container.state.svelte.ts';
  import { setDataTableLayout } from './data-table-layout.ts';
  import {
    DATA_TABLE_FEATURES,
    alignClass,
    buildGridTemplate,
    cardLayoutWidthOf,
    cellAlignClass,
    groupByCardSlot,
    headAlignClass,
    minTableWidthOf,
    type ColumnAlign,
    type DataTableColumn,
    type DataTableFeatures,
  } from './data-table.ts';

  type TableRowOf = Row<DataTableFeatures, TData>;

  interface Props {
    columns: DataTableColumn<TData>[];
    data: TData[];
    onRowClick?: (row: TableRowOf) => void;
    getRowId?: (row: TData, index: number) => string;
    isRowSelected?: (row: TData) => boolean;
    /** Rendered in a full-width row under the row it belongs to. */
    expandedContent?: Snippet<[TableRowOf]>;
    isRowExpanded?: (row: TData) => boolean;
    alignColumnsCenter?: boolean;
    alignRowsCenter?: boolean;
    /**
     * What an empty table shows in its body, in place of the default "No results": a compact
     * `EmptyState` of the page (a search with no match and its action, or a first item to add).
     */
    empty?: Snippet;
  }

  let {
    columns,
    data,
    onRowClick,
    getRowId,
    isRowSelected,
    expandedContent,
    isRowExpanded,
    alignColumnsCenter = false,
    alignRowsCenter = false,
    empty,
  }: Props = $props();

  // Getters: the adapter re-reads them, which keeps `getRowModel()` in step with the data.
  const table = createTable<DataTableFeatures, TData>({
    features: DATA_TABLE_FEATURES,
    get columns() {
      return columns;
    },
    get data() {
      return data;
    },
    get getRowId() {
      return getRowId;
    },
  });

  const gridTemplateColumns = $derived(buildGridTemplate(columns));
  const minTableWidth = $derived(minTableWidthOf(columns));
  const rowStyle = $derived(`grid-template-columns: ${gridTemplateColumns}`);

  const defaultAlign = (centered: boolean): ColumnAlign => (centered ? 'center' : 'left');

  // Measured on the table's own box: the sidebar takes part of the viewport.
  const layout = createCompactContainer(() => cardLayoutWidthOf(columns));
  setDataTableLayout({
    get isCard() {
      return layout.isCompact;
    },
  });

  const headerLabelOf = (header: unknown): string | undefined =>
    typeof header === 'string' ? header : undefined;
</script>

<!-- The state of an empty table. Its row is not a `data-table-row`: the pagination measures
  those, and the height of this state is not the height of a row. -->
{#snippet emptyState()}
  {#if empty}
    {@render empty()}
  {:else}
    <EmptyState icon={SearchXIcon} title={t(dataTableMessages.noResults)} size="compact" />
  {/if}
{/snippet}

{#snippet card(row: TableRowOf)}
  {@const selected = isRowSelected?.(row.original) ?? false}
  {@const slots = groupByCardSlot(row.getAllCells())}
  <!-- A row is a click target, not a control: its actions are real buttons. -->
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    data-slot="data-table-card"
    data-part="data-table-row"
    data-state={selected ? 'selected' : undefined}
    onclick={() => onRowClick?.(row)}
    class={cn(
      'flex min-w-0 flex-col gap-2.5 rounded-2xl border border-border/70 bg-card py-3 pr-2 pl-3.5 text-sm shadow-[0_1px_2px_oklch(0_0_0/0.04)] transition-colors duration-150',
      onRowClick && 'cursor-pointer',
      onRowClick && !selected && 'active:bg-muted/40',
      'data-[context-menu=open]:bg-muted/40',
      selected && 'border-primary/60 bg-primary/[0.07]',
    )}
  >
    {#if slots.title.length > 0 || slots.actions.length > 0}
      <div class="flex min-w-0 items-center gap-2">
        <div class="flex min-w-0 flex-1 items-center gap-3">
          <!-- `-m-1 p-1`: the clip keeps the focus ring of a control in the cell. -->
          {#each slots.title as cell (cell.id)}
            <div class="-m-1 min-w-0 overflow-hidden p-1 last:min-w-26 last:flex-1">
              <FlexRender {cell} />
            </div>
          {/each}
        </div>
        {#if slots.actions.length > 0}
          <!-- 8 px between two columns: a focus ring (4 px) does not touch the control beside it. -->
          <div class="flex shrink-0 items-center gap-2">
            {#each slots.actions as cell (cell.id)}
              <div><FlexRender {cell} /></div>
            {/each}
          </div>
        {/if}
      </div>
    {/if}

    {#each slots.body as cell (cell.id)}
      <!-- Cells built for a centred column: in a card they start at the left edge. -->
        <div class="min-w-0 pr-1.5 *:justify-start"><FlexRender {cell} /></div>
    {/each}

    {#if slots.meta.length > 0}
      <dl class="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-1.5 pr-1.5">
        {#each slots.meta as cell (cell.id)}
          {@const label = headerLabelOf(cell.column.columnDef.header)}
          <div class="flex min-w-0 items-center gap-2">
            {#if label}
              <dt
                class="text-[0.625rem] font-semibold tracking-[0.08em] whitespace-nowrap text-muted-foreground/90 uppercase"
              >
                {label}
              </dt>
            {/if}
            <dd class="min-w-0 *:items-start *:justify-start"><FlexRender {cell} /></dd>
          </div>
        {/each}
      </dl>
    {/if}
  </div>
{/snippet}

<!-- A table that replaces its skeleton fades in. A new row fades in by itself (`TableRow`). -->
<div {@attach layout.measure} class="h-full w-full" in:enter>
  {#if layout.isCompact}
    <ul class="flex flex-col gap-2.5">
      {#each table.getRowModel().rows as row (row.id)}
        <li class="flex flex-col" in:enter animate:reflow>
          {@render card(row)}
          {#if (isRowExpanded?.(row.original) ?? false) && expandedContent}
            <div
              class="mx-2 -mt-2 overflow-hidden rounded-b-2xl border border-t-0 border-border/70 bg-muted/30 pt-2"
              in:unfold
              out:fold
            >
              {@render expandedContent(row)}
            </div>
          {/if}
        </li>
      {:else}
      <li class="rounded-2xl border border-border/70 bg-card" in:enter>{@render emptyState()}</li>
    {/each}
  </ul>
{:else}
    <!-- Inset rows: the frame keeps a 6 px margin around the header and the rows, which are
      rounded and spaced instead of divided by lines. `scroll-pt-10`: a row control that the
      keyboard scrolls into view stops below the sticky header (6 px + 34 px). -->
    <TableFrame class="relative h-full scroll-pt-10 overflow-auto">
      <!-- Rows are CSS grids (see `buildGridTemplate`); table, thead and tbody stay blocks so
        the header can stick. They lose their implicit ARIA roles: restate them. -->
      <!-- svelte-ignore a11y_no_redundant_roles -->
      <table
        role="table"
        class="block w-full text-sm"
        style:min-width={minTableWidth > 0 ? `${minTableWidth}px` : undefined}
      >
        <!-- The card behind the sticky header hides the rows that scroll under it. -->
        <TableHeader role="rowgroup" class="sticky top-0 z-10 block bg-card pb-0.5">
          {#each table.getHeaderGroups() as headerGroup (headerGroup.id)}
            <TableRow role="row" class="grid" style={rowStyle}>
              {#each headerGroup.headers as header (header.id)}
                {@const align = header.column.columnDef.meta?.align ?? defaultAlign(alignColumnsCenter)}
                <TableHead
                  role="columnheader"
                  class={cn(
                    'flex min-w-0 items-center overflow-hidden',
                    alignClass[align],
                    headAlignClass[align],
                    header.column.columnDef.meta?.class,
                  )}
                >
                  {#if !header.isPlaceholder}
                    {#if header.column.columnDef.meta?.srOnlyHeader}
                      <span class="sr-only"><FlexRender {header} /></span>
                    {:else}
                      <FlexRender {header} />
                    {/if}
                  {/if}
                </TableHead>
              {/each}
            </TableRow>
          {/each}
        </TableHeader>

        <TableBody role="rowgroup" class="flex flex-col gap-0.5">
          {#each table.getRowModel().rows as row (row.id)}
            {@const selected = isRowSelected?.(row.original) ?? false}
            <TableRow
              role="row"
              data-part="data-table-row"
              data-state={selected ? 'selected' : undefined}
              onclick={onRowClick && (() => onRowClick(row))}
              style={rowStyle}
              class="grid min-h-14"
            >
              {#each row.getAllCells() as cell (cell.id)}
                {@const align = cell.column.columnDef.meta?.align ?? defaultAlign(alignRowsCenter)}
                <TableCell
                  role="cell"
                  class={cn(
                    'flex min-w-0 items-center overflow-hidden',
                    alignClass[align],
                    cell.column.columnDef.meta?.class,
                  )}
                >
                  <div class={cn('w-full min-w-0', cellAlignClass[align])}>
                    <FlexRender {cell} />
                  </div>
                </TableCell>
              {/each}
            </TableRow>

            {#if (isRowExpanded?.(row.original) ?? false) && expandedContent}
              <TableRow role="row" class="grid grid-cols-[minmax(0,1fr)]">
                <TableCell role="cell" class="min-w-0 overflow-hidden bg-muted/30 p-0">
                  <div in:unfold out:fold>{@render expandedContent(row)}</div>
                </TableCell>
              </TableRow>
            {/if}
          {:else}
            <TableRow role="row" class="grid grid-cols-[minmax(0,1fr)]">
              <TableCell role="cell" class="min-w-0 p-0 whitespace-normal">
                {@render emptyState()}
              </TableCell>
            </TableRow>
          {/each}
        </TableBody>
      </table>
    </TableFrame>
  {/if}
</div>
