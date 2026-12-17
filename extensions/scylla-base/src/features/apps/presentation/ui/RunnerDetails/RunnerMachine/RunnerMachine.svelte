<script lang="ts">
  import type { RunnerPage } from '../runner-page.state.svelte.ts';
  import RunnerKeysCard from '../RunnerKeysCard.svelte';
  import RunnerMachineCard from '../RunnerMachineCard/RunnerMachineCard.svelte';
  import RunnerUninstallCard from './RunnerUninstallCard.svelte';

  let { page }: { page: RunnerPage } = $props();

  const runner = $derived(page.runner!);
</script>

<!-- The machine of the runner, the keys of its machines, and how to remove it from them. -->
<div class="flex flex-col gap-4">
  <RunnerMachineCard {runner} />
  <RunnerKeysCard
    runnerId={runner.id}
    keys={page.keys}
    onNewCode={page.canNewCode && !runner.disabledAt ? page.connect : undefined}
    canRename={page.canRename}
    canRevoke={page.canRevoke}
  />
  {#if runner.host?.os}
    <RunnerUninstallCard os={runner.host.os} program={runner.host.program} />
  {/if}
</div>
