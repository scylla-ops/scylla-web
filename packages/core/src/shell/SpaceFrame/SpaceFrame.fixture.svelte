<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { SidebarProvider } from '@scylla/ui/primitives';
  import type { ShellConfig } from '../shell-config.ts';
  import SpaceFrame from './SpaceFrame.svelte';

  let {
    config,
    section,
  }: { config: ShellConfig; section: ComponentProps<typeof SpaceFrame>['section'] } = $props();
</script>

<SidebarProvider class="h-svh w-full">
  <SpaceFrame {config} {section}>
    <p>page content</p>
  </SpaceFrame>
</SidebarProvider>
