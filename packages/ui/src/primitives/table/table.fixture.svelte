<script lang="ts">
  import Table from './table.svelte';
  import TableBody from './table-body.svelte';
  import TableCell from './table-cell.svelte';
  import TableHead from './table-head.svelte';
  import TableHeader from './table-header.svelte';
  import TableRow from './table-row.svelte';
  import type { TableDensity } from './table-density.ts';

  interface Props {
    density?: TableDensity;
  }

  let { density }: Props = $props();
</script>

<Table {density} aria-label="Runs">
  <TableHeader>
    <TableRow>
      <TableHead>Pipeline</TableHead>
      <TableHead class="pb-1.5">Runs</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    <TableRow class="h-[26px]" onclick={() => {}}>
      <TableCell>build</TableCell>
      <TableCell class="pr-2">128</TableCell>
    </TableRow>
  </TableBody>
</Table>
