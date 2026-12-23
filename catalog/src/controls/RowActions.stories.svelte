<script module lang="ts">
  import CopyIcon from '@lucide/svelte/icons/copy';
  import PencilIcon from '@lucide/svelte/icons/pencil';
  import PlayIcon from '@lucide/svelte/icons/play';
  import TrashIcon from '@lucide/svelte/icons/trash-2';
  import { DataTable, IconButton, RowActions, type DataTableColumn } from '@scylla/ui';
  import { DropdownMenuItem, DropdownMenuSeparator } from '@scylla/ui/primitives';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import { renderSnippet } from '@tanstack/svelte-table';
  import Specimen from '../Specimen.svelte';

  interface Pipeline extends Record<string, unknown> {
    id: string;
    name: string;
    branch: string;
  }

  const PIPELINES: Pipeline[] = [
    { id: 'p-1', name: 'build', branch: 'main' },
    { id: 'p-2', name: 'deploy', branch: 'release/0.8' },
  ];

  const { Story } = defineMeta({ title: 'Controls/RowActions', component: RowActions });
</script>

<script lang="ts">
  let selected = $state('p-1');

  const columns: DataTableColumn<Pipeline>[] = [
    { id: 'name', header: 'Pipeline', accessorKey: 'name', minSize: 120, meta: { card: 'title' } },
    { id: 'branch', header: 'Branch', accessorKey: 'branch', minSize: 120 },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => renderSnippet(rowCell, row.original),
      // The paddings of the cell, two controls of 32 px and their gap.
      size: 100,
      minSize: 100,
      meta: { align: 'right', card: 'actions', srOnlyHeader: true },
    },
  ];
</script>

{#snippet items()}
  <DropdownMenuItem><PencilIcon />Edit</DropdownMenuItem>
  <DropdownMenuItem><CopyIcon />Duplicate</DropdownMenuItem>
  <DropdownMenuSeparator />
  <DropdownMenuItem variant="destructive"><TrashIcon />Delete</DropdownMenuItem>
{/snippet}

{#snippet actions(name: string, busy = false, menu = true)}
  <RowActions {name} {menu}>
    {#snippet primary()}
      <IconButton
        icon={PlayIcon}
        tooltip="Run"
        {busy}
        onclick={event => event.stopPropagation()}
      />
    {/snippet}
    {@render items()}
  </RowActions>
{/snippet}

{#snippet rowCell(pipeline: Pipeline)}
  {@render actions(pipeline.name)}
{/snippet}

<Story name="Variants and states" asChild>
  <div class="flex flex-wrap items-end gap-8">
    <Specimen label="main action and menu">{@render actions('build')}</Specimen>
    <Specimen label="hover" state="hover">{@render actions('build')}</Specimen>
    <Specimen label="focus" state="focus">{@render actions('build')}</Specimen>
    <Specimen label="main action busy">{@render actions('build', true)}</Specimen>
    <Specimen label="no item in the menu">{@render actions('build', false, false)}</Specimen>
    <Specimen label="menu only">
      <RowActions name="build">{@render items()}</RowActions>
    </Specimen>
  </div>
</Story>

{#snippet table()}
  <DataTable
    {columns}
    data={PIPELINES}
    getRowId={pipeline => pipeline.id}
    isRowSelected={pipeline => pipeline.id === selected}
    onRowClick={row => (selected = row.original.id)}
  />
{/snippet}

<Story name="In a table and in cards" asChild>
  <div class="flex flex-col gap-10">
    <div class="max-w-3xl">{@render table()}</div>
    <Specimen label="below 640 px: the end of the top line of the card" class="w-96">
      <div class="w-96">{@render table()}</div>
    </Specimen>
  </div>
</Story>
