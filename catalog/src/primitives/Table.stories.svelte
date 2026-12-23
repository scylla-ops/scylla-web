<script module lang="ts">
  import {
    Table,
    TableBody,
    TableCell,
    TableFrame,
    TableHead,
    TableHeader,
    TableRow,
  } from '@scylla/ui/primitives';
  import { defineMeta } from '@storybook/addon-svelte-csf';

  const ROWS = [
    { id: 'build', runs: 128, state: 'Passed' },
    { id: 'deploy', runs: 42, state: 'Failed' },
    { id: 'nightly', runs: 7, state: 'Running' },
  ];

  const { Story } = defineMeta({
    title: 'Primitives/Table',
    component: Table,
    subcomponents: { TableFrame, TableHeader, TableBody, TableRow, TableHead, TableCell },
  });
</script>

<Story name="In a frame" asChild>
  <TableFrame class="max-w-xl">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Pipeline</TableHead>
          <TableHead class="text-right">Runs</TableHead>
          <TableHead>State</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {#each ROWS as row, index (row.id)}
          <TableRow
            class="h-14"
            data-state={index === 1 ? 'selected' : undefined}
            onclick={() => {}}
          >
            <TableCell class="font-medium">{row.id}</TableCell>
            <TableCell class="text-right">{row.runs}</TableCell>
            <TableCell>{row.state}</TableCell>
          </TableRow>
        {/each}
      </TableBody>
    </Table>
  </TableFrame>
</Story>

<Story name="In a card with a border" asChild>
  <div class="flex max-w-xl flex-col gap-4 rounded-2xl border bg-card p-4">
    <p class="text-sm font-medium">Parameters</p>
    <div class="relative -m-1.5 overflow-x-auto p-1.5">
      <Table class="text-xs">
        <TableHeader>
          <TableRow>
            <TableHead>Pipeline</TableHead>
            <TableHead class="text-right">Runs</TableHead>
            <TableHead>State</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {#each ROWS as row (row.id)}
            <TableRow>
              <TableCell class="font-mono">{row.id}</TableCell>
              <TableCell class="text-right">{row.runs}</TableCell>
              <TableCell class="whitespace-normal text-muted-foreground">{row.state}</TableCell>
            </TableRow>
          {/each}
        </TableBody>
      </Table>
    </div>
  </div>
</Story>

<Story name="Compact" asChild>
  <div class="max-w-md rounded-2xl border bg-muted/30 p-6">
    <Table density="compact" class="table-fixed text-xs">
      <TableHeader>
        <TableRow>
          <TableHead class="pb-1.5">Pipeline</TableHead>
          <TableHead class="w-14 pb-1.5 text-right">Runs</TableHead>
          <TableHead class="w-20 pb-1.5 text-right">State</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {#each ROWS as row (row.id)}
          <TableRow class="h-[26px]">
            <TableCell class="pr-2 text-sm font-medium">{row.id}</TableCell>
            <TableCell class="text-right tabular-nums">{row.runs}</TableCell>
            <TableCell class="text-right text-muted-foreground">{row.state}</TableCell>
          </TableRow>
        {/each}
      </TableBody>
    </Table>
  </div>
</Story>
