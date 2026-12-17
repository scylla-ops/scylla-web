<script lang="ts">
  import { SidebarProvider } from '@scylla/ui/primitives';
  import type { ShownSidebarHolder } from '../AppSidebar/shown-sidebar.state.svelte.ts';
  import type { ShellConfig } from '../shell-config.ts';
  import TopBar from './TopBar.svelte';

  let { config, shownSidebar }: { config: ShellConfig; shownSidebar?: ShownSidebarHolder } =
    $props();
</script>

<SidebarProvider>
  <TopBar {config} {shownSidebar} />
</SidebarProvider>
