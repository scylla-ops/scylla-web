<script lang="ts">
  import type { Snippet } from 'svelte';
  import Table2Icon from '@lucide/svelte/icons/table-2';
  import IconButton from '../../controls/IconButton/IconButton.svelte';
  import ScyllaDialog from '../../feedback/ScyllaDialog/ScyllaDialog.svelte';
  import { t } from '../../i18n/lingui.adapter.svelte.ts';
  import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
  } from '../../primitives/index.ts';
  import type { ChartData } from './chart-data.ts';
  import { chartDataMessages as messages } from './chart-data.messages.ts';

  interface Props {
    /** The title of the chart: it names the button and the dialog. */
    title: string;
    data: ChartData;
    /** A small chart that is the button itself, where a header has no room for the icon. */
    children?: Snippet;
  }

  let { title, data, children }: Props = $props();

  let open = $state(false);
  const name = $derived(t(messages.dataOf(title)));
</script>

<!--
  The values that the marks give on a hover only, in a table that the keyboard and a screen reader
  reach. `-my-0.5`: the button of 24 px keeps the header line at 20 px.
-->
{#if children}
  <button
    type="button"
    aria-label={t(messages.showDataOf(title))}
    data-hint={t(messages.showData)}
    class="flex cursor-pointer items-center rounded-sm"
    onclick={() => (open = true)}
  >
    {@render children()}
  </button>
{:else}
  <IconButton
    icon={Table2Icon}
    tooltip={t(messages.showData)}
    label={t(messages.showDataOf(title))}
    class="-my-0.5 size-6"
    iconClass="size-3.5"
    onclick={() => (open = true)}
  />
{/if}

<ScyllaDialog
  {open}
  onOpenChange={next => (open = next)}
  title={name}
  description={data.description}
  size="2xl"
>
  <div class="relative -m-1 overflow-x-auto p-1">
    <Table aria-label={name}>
      <TableHeader>
        <TableRow>
          {#each data.columns as column, index (index)}
            <TableHead scope="col">{column}</TableHead>
          {/each}
        </TableRow>
      </TableHeader>
      <TableBody>
        {#each data.rows as row (row.key)}
          <TableRow>
            <th
              scope="row"
              class="px-4 py-2.5 text-left align-middle font-normal whitespace-nowrap first:rounded-l-[10px]"
            >
              {row.label}
            </th>
            {#each row.cells as cell, index (index)}
              <TableCell class="tabular-nums">{cell}</TableCell>
            {/each}
          </TableRow>
        {/each}
      </TableBody>
    </Table>
  </div>
</ScyllaDialog>
