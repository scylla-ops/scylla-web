<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ErrorState, ScyllaLoadingScreen } from '@scylla/ui';
  import { createShell } from '@base/shell/presentation/layout/shell.state.svelte.ts';
  import SessionLine from '../SessionLine/SessionLine.svelte';
  import FirstWorkspace from './FirstWorkspace.svelte';

  let { children }: { children: Snippet } = $props();

  const shell = createShell();
</script>

{#if shell.failure}
  <main class="flex min-h-svh flex-col items-center justify-center gap-6 p-4">
    <ErrorState {...shell.failure} />
    <SessionLine />
  </main>
{:else if shell.isLoading}
  <ScyllaLoadingScreen />
{:else if !shell.hasWorkspaces}
  <FirstWorkspace isPending={shell.isCreating} onSubmit={shell.createFirstWorkspace} />
{:else}
  {@render children()}
{/if}
