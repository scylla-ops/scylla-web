<script module lang="ts">
  import GitBranchIcon from '@lucide/svelte/icons/git-branch';
  import { HintHost } from '@scylla/ui';
  import { Button } from '@scylla/ui/primitives';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Specimen from '../Specimen.svelte';

  const { Story } = defineMeta({ title: 'Data display/HintHost', component: HintHost });
  const NAME = 'deploy-to-production-europe-west-1';
</script>

<!-- One host for the page. Hover, tab to, or tap each text. -->
<Story name="Cases" asChild>
  <HintHost />
  <div class="flex flex-wrap items-end gap-10 pt-12">
    <Specimen label="fits: no hint" class="w-72">
      <span class="block truncate text-sm" data-hint={NAME}>{NAME}</span>
    </Specimen>
    <Specimen label="cut: the whole text" class="w-40">
      <span class="block truncate text-sm" data-hint={NAME}>{NAME}</span>
    </Specimen>
    <Specimen label="an icon: what it means">
      <span class="inline-flex" data-hint="Branch">
        <GitBranchIcon class="size-4" aria-hidden="true" /><span class="sr-only">Branch</span>
      </span>
    </Specimen>
    <Specimen label="a control: more than its name">
      <Button variant="outline" data-hint="Puts each step in its place">Arrange</Button>
    </Specimen>
  </div>
</Story>
