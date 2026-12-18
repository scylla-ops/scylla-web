<script module lang="ts">
  import { ErrorState } from '@scylla/ui';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Specimen from '../Specimen.svelte';

  /**
   * A part of the page that could not load. With `onRetry`, it shows "Try again", and `retrying`
   * keeps the state on screen during the new try. `size="compact"` goes in a container with its own
   * frame.
   */
  const { Story } = defineMeta({ title: 'Feedback/ErrorState', component: ErrorState });
</script>

<Story name="Cases" asChild>
  <div class="grid max-w-xl gap-10">
    <Specimen label="default texts" class="w-full"><ErrorState /></Specimen>
    <Specimen label="title and message" class="w-full">
      <ErrorState title="The pipelines did not load" message="The server does not answer. Try again in a minute." />
    </Specimen>
    <Specimen label="a query in error: Try again" class="w-full">
      <ErrorState onRetry={() => {}} />
    </Specimen>
    <Specimen label="the retry runs: the button keeps its size" class="w-full">
      <ErrorState onRetry={() => {}} retrying />
    </Specimen>
    <Specimen label="compact, in a card" class="w-full">
      <div class="rounded-2xl border bg-card">
        <ErrorState size="compact" onRetry={() => {}} />
      </div>
    </Specimen>
  </div>
</Story>
