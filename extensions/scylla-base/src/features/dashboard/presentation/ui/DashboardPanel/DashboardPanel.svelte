<script lang="ts">
  import { t } from '@scylla/ui/i18n';
  import { dashboardMessages } from '@base/features/dashboard/presentation/messages/dashboard.messages.ts';
  import { editorMessages } from '@base/features/dashboard/presentation/messages/editor.messages.ts';
  import { dashboardEditor } from '@base/features/dashboard/presentation/ui/dashboard-editor.state.svelte.ts';
  import { createDashboards } from '@base/features/dashboard/presentation/ui/dashboards.state.svelte.ts';
  import EditPanel from './EditPanel.svelte';
  import ViewPanel from './ViewPanel.svelte';

  const dashboards = createDashboards();

  const edited = $derived(
    dashboardEditor.active ? dashboards.dashboardOf(dashboardEditor.dashboardId) : undefined,
  );
</script>

<div data-slot="dashboard-panel" class="flex min-h-0 flex-1 flex-col">
  <!-- On the line of the top bar, as the title of each second sidebar. One title for the two
       modes: the start of the edit mode changes its text and does not move it. -->
  <div class="flex h-17 shrink-0 items-center px-4">
    <div class="relative min-w-0 flex-1">
      <h2 class="truncate text-base">
        {t(dashboardEditor.active ? editorMessages.editDashboard : dashboardMessages.dashboard)}
      </h2>
      {#if edited}
        <!-- Out of the flow, below the title: it never moves the title. -->
        <p class="absolute inset-x-0 top-full truncate text-xs text-muted-foreground">
          {edited.name}
        </p>
      {/if}
    </div>
  </div>
  {#if dashboardEditor.active}
    <EditPanel />
  {:else}
    <ViewPanel />
  {/if}
</div>
