<script module lang="ts">
  import SearchXIcon from '@lucide/svelte/icons/search-x';
  import XIcon from '@lucide/svelte/icons/x';
  import {
    DataTable,
    EmptyState,
    StatusShape,
    type DataTableColumn,
    type StatusState,
  } from '@scylla/ui';
  import { Button } from '@scylla/ui/primitives';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import { renderComponent } from '@tanstack/svelte-table';
  import Specimen from '../Specimen.svelte';

  interface Run extends Record<string, unknown> {
    id: string;
    pipeline: string;
    state: StatusState;
    branch: string;
    duration: string;
  }

  const RUNS: Run[] = [
    { id: 'r-128', pipeline: 'build', state: 'success', branch: 'main', duration: '1 min 12 s' },
    { id: 'r-127', pipeline: 'deploy', state: 'failed', branch: 'main', duration: '4 min 3 s' },
    { id: 'r-126', pipeline: 'nightly', state: 'running', branch: 'release/0.7', duration: '12 s' },
    { id: 'r-125', pipeline: 'lint', state: 'pending', branch: 'feat/catalog', duration: '-' },
  ];

  const COLUMNS: DataTableColumn<Run>[] = [
    {
      id: 'state',
      header: 'State',
      size: 72,
      minSize: 72,
      meta: { align: 'center', card: 'actions' },
      cell: ({ row }) =>
        renderComponent(StatusShape, { state: row.original.state, label: row.original.state, size: 20 }),
    },
    { id: 'pipeline', header: 'Pipeline', accessorKey: 'pipeline', minSize: 120, meta: { card: 'title' } },
    { id: 'branch', header: 'Branch', accessorKey: 'branch', minSize: 120 },
    {
      id: 'duration',
      header: 'Duration',
      accessorKey: 'duration',
      size: 120,
      minSize: 100,
      meta: { align: 'right' },
    },
  ];

  /**
   * The table of a list: the columns, the selection, a click on a row and an empty state. Below 640
   * px of its own width, it shows one card per row: each column tells its place in the card with
   * `meta.card`. Use it with `createPagination`, and give business ids as the row keys.
   */
  const { Story } = defineMeta({ title: 'Data display/DataTable', component: DataTable });
</script>

<script lang="ts">
  let selected = $state('r-127');

  // The rows of the story "Rows that come and go".
  let runs = $state<Run[]>([...RUNS]);
  let next = 129;
  let expanded = $state<string | null>(null);
  const addRun = () => {
    runs = [
      { id: `r-${next}`, pipeline: 'build', state: 'running', branch: 'main', duration: '1 s' },
      ...runs,
    ];
    next += 1;
  };
  const removeRun = () => (runs = runs.slice(1));
  const toggle = (id: string) => (expanded = expanded === id ? null : id);
</script>

{#snippet details()}
  <p class="p-3 text-sm text-muted-foreground">The steps of the run go here.</p>
{/snippet}

<Story name="Table" asChild>
  <div class="max-w-3xl">
    <DataTable
      columns={COLUMNS}
      data={RUNS}
      getRowId={run => run.id}
      isRowSelected={run => run.id === selected}
      onRowClick={row => (selected = row.original.id)}
    />
  </div>
</Story>

<Story name="Expanded row" asChild>
  <div class="max-w-3xl">
    <DataTable
      columns={COLUMNS}
      data={RUNS}
      getRowId={run => run.id}
      expandedContent={details}
      isRowExpanded={run => run.id === 'r-127'}
    />
  </div>
</Story>

<Story name="Cards (narrow box)" asChild>
  <Specimen label="below 640 px of its own width, one card per row" class="w-96">
    <div class="w-96">
      <DataTable
        columns={COLUMNS}
        data={RUNS}
        getRowId={run => run.id}
        isRowSelected={run => run.id === selected}
        onRowClick={row => (selected = row.original.id)}
      />
    </div>
  </Specimen>
</Story>

{#snippet noMatch()}
  <EmptyState
    size="compact"
    icon={SearchXIcon}
    title="No run matches"
    description="Try another search."
    action={{ label: 'Clear search', icon: XIcon, onSelect: () => {} }}
  />
{/snippet}

<Story name="Empty" asChild>
  <div class="flex max-w-3xl flex-col gap-10">
    <Specimen label="default: No results, the header stays" class="w-full">
      <DataTable columns={COLUMNS} data={[]} />
    </Specimen>
    <Specimen label="the empty state of the page (empty)" class="w-full">
      <DataTable columns={COLUMNS} data={[]} empty={noMatch} />
    </Specimen>
  </div>
</Story>

<Story name="Rows that come and go" asChild>
  <div class="flex max-w-3xl flex-col gap-3">
    <div class="flex items-center gap-2">
      <Button variant="outline" onclick={addRun}>Add a run</Button>
      <Button variant="outline" onclick={removeRun}>Remove the first</Button>
    </div>
    <DataTable
      columns={COLUMNS}
      data={runs}
      getRowId={run => run.id}
      expandedContent={details}
      isRowExpanded={run => run.id === expanded}
      onRowClick={row => toggle(row.original.id)}
    />
    <div class="w-96">
      <DataTable
        columns={COLUMNS}
        data={runs}
        getRowId={run => run.id}
        expandedContent={details}
        isRowExpanded={run => run.id === expanded}
        onRowClick={row => toggle(row.original.id)}
      />
    </div>
  </div>
</Story>
