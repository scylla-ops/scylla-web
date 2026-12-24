<script lang="ts">
  import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
  import ServerIcon from '@lucide/svelte/icons/server';
  import { Button } from '@scylla/ui/primitives';
  import { createAdminExit } from '@base/shell/presentation/layout/admin-exit.state.svelte.ts';

  const exit = createAdminExit();
  const host = window.location.host;
</script>

<!--
  The end of the top bar of the administration, after the trail: the server that it changes, and
  the way out. The button keeps `ml-auto`: a phone has no trail.
-->
<p class="hidden max-w-60 shrink-0 items-center gap-1.5 text-sm text-muted-foreground lg:flex">
  <ServerIcon class="size-4 shrink-0" />
  <span class="min-w-0 truncate" data-hint={host}>{host}</span>
</p>
<Button variant="outline" href={exit.href} class="ml-auto">
  <ArrowLeftIcon />
  {exit.label}
</Button>
