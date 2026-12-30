<script module lang="ts">
  import { ChartDataButton, Widget, type ChartData } from '@scylla/ui';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Specimen from '../Specimen.svelte';

  const DATA: ChartData = {
    columns: ['Day', 'Completed', 'Failed'],
    rows: [
      { key: '1', label: '1 Jul 2026', cells: ['12', '3'] },
      { key: '2', label: '2 Jul 2026', cells: ['8', '0'] },
      { key: '3', label: '3 Jul 2026', cells: ['–', '–'] },
    ],
  };

  const { Story } = defineMeta({ title: 'Widget/ChartDataButton', component: ChartDataButton });
</script>

<Story name="Places" asChild>
  <div class="grid gap-8">
    <Specimen label="At the end of the header: the line keeps its 20 px">
      <div class="@container/widgets h-40 w-80">
        <Widget size="s" class="h-full" title="Runs" meta="14 days" data={DATA}>The chart</Widget>
      </div>
    </Specimen>
    <Specimen label="xs: the small chart is the button">
      <div class="@container/widgets w-[600px]">
        <Widget size="xs" title="Runs" data={DATA}>
          {#snippet side()}
            <span class="flex h-8 items-end gap-1">
              {#each [60, 100, 30] as height (height)}
                <span class="w-2 rounded-xs bg-status-passed" style="height: {height}%"></span>
              {/each}
            </span>
          {/snippet}
          23
        </Widget>
      </div>
    </Specimen>
  </div>
</Story>
