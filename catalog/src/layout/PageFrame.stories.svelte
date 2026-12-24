<script module lang="ts">
  import { PageFrame, PageHeader } from '@scylla/ui';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Specimen from '../Specimen.svelte';

  const { Story } = defineMeta({ title: 'Layout/PageFrame', component: PageFrame });
</script>

{#snippet content()}
  <PageHeader title="Mail" description="How this server sends its messages." />
  <div class="rounded-xl border bg-card p-6 text-sm">The content of the page</div>
{/snippet}

<Story name="Cases" asChild>
  <div class="grid gap-10">
    <Specimen label="full" class="w-full"><PageFrame>{@render content()}</PageFrame></Specimen>
    <Specimen label="column: 896 px, centered" class="w-full">
      <PageFrame width="column">{@render content()}</PageFrame>
    </Specimen>
    <Specimen label="fill: the page has its own scroll area" class="h-64 w-full">
      <PageFrame fill>{@render content()}</PageFrame>
    </Specimen>
  </div>
</Story>
