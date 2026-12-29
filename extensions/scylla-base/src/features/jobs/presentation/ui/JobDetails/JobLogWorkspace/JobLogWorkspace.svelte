<script lang="ts">
  import { ResizableHandle, ResizablePane, ResizablePaneGroup } from '@scylla/ui/primitives';
  import { createCompactContainer } from '@scylla/ui/state';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { isActiveStatus } from '@shared/domain/structs/job-status.struct.ts';
  import type { JobEntity } from '@base/features/jobs/domain/entities/job.entity.ts';
  import { jobLogMessages } from '@base/features/jobs/presentation/messages/job-log.messages.ts';
  import type { LogDisplay } from '@base/features/jobs/presentation/ui/jobs-log/log-display-settings.state.svelte.ts';
  import JobLogViewer from '@base/features/jobs/presentation/ui/jobs-log/JobLogViewer/JobLogViewer.svelte';
  import type { JobLogPlaceState } from '../job-log-place.state.svelte.ts';
  import NodePathNote from '../NodePathNote.svelte';
  import JobGraphWorkspace from './JobGraphWorkspace.svelte';
  import { createJobLogWorkspace, JOB_LOG_SPLIT_MIN_WIDTH_PX } from './job-log-workspace.state.svelte.ts';
  import JobNodeList from './JobNodeList.svelte';
  import JobNodeSelect from './JobNodeSelect.svelte';

  interface Props {
    job: JobEntity;
    place: JobLogPlaceState;
    display: LogDisplay;
  }

  let { job, place, display }: Props = $props();

  const workspace = createJobLogWorkspace(
    () => job,
    () => place.nodeId,
  );
  const layout = createCompactContainer(JOB_LOG_SPLIT_MIN_WIDTH_PX);

  // A job from before the snapshot of the nodes has no graph.
  const graphView = $derived(display.current.nodeView === 'graph' && job.nodes.length > 0);
</script>

{#snippet note()}
  {#if workspace.selected}
    <NodePathNote
      node={job.nodes.find(node => node.id === workspace.selected?.id)}
      execution={workspace.selected.execution}
      path={workspace.path}
    />
  {/if}
{/snippet}

{#snippet viewer()}
  <JobLogViewer
    tail={workspace.tail}
    nodeId={workspace.nodeId}
    title={workspace.title}
    {display}
    isLive={isActiveStatus(job.status)}
    fullscreen={place.fullscreen}
    onFullscreenChange={place.setFullscreen}
    fileName={workspace.fileName}
    {note}
    unavailable={workspace.unavailable}
    onClose={graphView ? place.close : undefined}
  />
{/snippet}

{#snippet list(compact: boolean)}
  <JobNodeList
    {job}
    items={workspace.items}
    selectedId={workspace.nodeId}
    errorCount={workspace.tail.errorCount}
    onSelect={place.select}
    {display}
    {compact}
  />
{/snippet}

<!--
  The nodes beside the log, which takes the rest of the room, or the graph with the log in a
  panel; only the log scrolls. In full screen, the same view covers the app with the nodes as a rail. Paneforge keeps the width of the
  list in `paneforge:scylla.job.log-split` (tracker registry).
-->
<div
  {@attach layout.measure}
  class={cn(
    'flex min-h-0 min-w-0 flex-1 flex-col gap-2',
    place.fullscreen && 'fixed inset-0 z-50 bg-background p-3',
  )}
>
  {#if graphView}
    <JobGraphWorkspace
      {job}
      items={workspace.items}
      selectedId={workspace.nodeId}
      open={place.open}
      onSelect={place.select}
      {display}
      onClose={place.close}
      stacked={layout.isCompact}
      log={viewer}
    />
  {:else if layout.isCompact}
    <JobNodeSelect
      items={workspace.items}
      selectedId={workspace.nodeId}
      errorCount={workspace.tail.errorCount}
      onSelect={place.select}
    />
    <div class="min-h-0 flex-1">{@render viewer()}</div>
  {:else}
    <!-- paneforge clips each pane (an inline `overflow: hidden`): `overflow-visible!` shows the
         rings of the rows and the shadow of the log. The panes cannot collapse. -->
    <ResizablePaneGroup
      direction="horizontal"
      autoSaveId="scylla.job.log-split"
      class="min-h-0 overflow-visible!"
    >
      <ResizablePane
        id="job-log-nodes"
        order={1}
        defaultSize={26}
        minSize={14}
        maxSize={50}
        class="min-w-0 overflow-visible!"
      >
        {@render list(place.fullscreen)}
      </ResizablePane>
      <ResizableHandle aria-label={t(jobLogMessages.resizeList)} class="mx-1.5" />
      <ResizablePane id="job-log-viewer" order={2} minSize={40} class="min-w-0 overflow-visible!">
        {@render viewer()}
      </ResizablePane>
    </ResizablePaneGroup>
  {/if}
</div>
