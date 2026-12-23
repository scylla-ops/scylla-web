<script module lang="ts">
  import { ListSkeleton } from '@scylla/ui';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Specimen from '../Specimen.svelte';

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
    <Specimen label="table in a narrow box: the cards of DataTable (136 px)" class="w-80">
      <ListSkeleton variant="table" rows={2} />
    </Specimen>
    <Specimen label="table in a narrow box: cards of 114 px, 12 px apart" class="w-80">
      <ListSkeleton
        variant="table"
        rows={2}
        cardHeight={114}
        class="gap-3"
        rowClass="rounded-xl"
      />
    </Specimen>
  </div>
</Story>
