<script module lang="ts">
  import { ListSkeleton } from '@scylla/ui';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Specimen from '../Specimen.svelte';

  /**
   * A list or a table that loads. It has the shape and the size of the content that comes.
   * `variant="table"` with `rowHeight` gives the frame and the rows of a table.
   */
  const { Story } = defineMeta({ title: 'Feedback/ListSkeleton', component: ListSkeleton });
</script>

<Story name="Cases" asChild>
  <div class="grid max-w-3xl gap-10">
    <Specimen label="rows" class="w-full"><ListSkeleton label="Loading the pipelines" /></Specimen>
    <Specimen label="with a header" class="w-full"><ListSkeleton header rows={2} /></Specimen>
    <Specimen label="grid of cards" class="w-full">
      <ListSkeleton rows={6} rowClass="h-28 w-full rounded-xl" class="grid grid-cols-3 gap-3" />
    </Specimen>
    <Specimen label="table: the rows of DataTable (56 px)" class="w-full">
      <ListSkeleton variant="table" rows={4} />
    </Specimen>
    <Specimen label="table with rows of 60 px" class="w-full">
      <ListSkeleton variant="table" rows={3} rowHeight={60} />
    </Specimen>
  </div>
</Story>
