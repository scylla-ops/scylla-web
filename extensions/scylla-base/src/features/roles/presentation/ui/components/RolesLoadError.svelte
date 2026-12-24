<script lang="ts">
  import { ErrorState } from '@scylla/ui';
  import type { LoadFailure } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { ScyllaError } from '@shared/utils/scylla-error.ts';

  interface Props {
    error: unknown;
    failure: LoadFailure;
  }

  let { error, failure }: Props = $props();

  // `error` is `null` while the new try runs: the trace of the failure stays until it settles.
  let held: string | undefined;
  const trace = $derived.by(() => {
    if (!failure.retrying || held === undefined) held = ScyllaError.from(error).trace();
    return held;
  });
</script>

<ErrorState {...failure}>
  <!-- With no network, there is no answer of the server to show. -->
  {#if failure.onRetry}
    <code class="rounded bg-muted px-2 py-1 font-mono text-xs text-muted-foreground">
      {trace}
    </code>
  {/if}
</ErrorState>
