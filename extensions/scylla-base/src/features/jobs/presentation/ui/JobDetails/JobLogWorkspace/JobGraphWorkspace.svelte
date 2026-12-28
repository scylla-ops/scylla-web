<script lang="ts">
  import type { Snippet } from 'svelte';
  import { StatusShape } from '@scylla/ui';
  import {
    buttonVariants,
    ResizableHandle,
    ResizablePane,
    ResizablePaneGroup,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { toStatusState } from '@shared/utils/job-status.utils.ts';
  import { getStatusConfig } from '@shared/utils/status-config.ts';
  import type { JobEntity } from '@base/features/jobs/domain/entities/job.entity.ts';
  import { jobLogMessages } from '@base/features/jobs/presentation/messages/job-log.messages.ts';
  import type { LogDisplay } from '@base/features/jobs/presentation/ui/jobs-log/log-display-settings.state.svelte.ts';
  import JobGraph from '../JobGraph/JobGraph.svelte';
  import NodeViewSwitch from './NodeViewSwitch.svelte';
  import type { NodeItem } from './job-log-workspace.state.svelte.ts';

  interface Props {
    job: JobEntity;
    /** The whole job first, then its steps. */
    items: NodeItem[];
    /** The node of the open panel, `null` for the whole job. */
    selectedId: string | null;
    /** Whether the log panel is open. */
    open: boolean;
    onSelect: (nodeId: string | null) => void;
    display: LogDisplay;
    /** Under the split width: the panel covers the graph. */
    compact: boolean;
    panel: Snippet;
  }

  let { job, items, selectedId, open, onSelect, display, compact, panel }: Props = $props();

  // The whole job, the checkout and the runner are not nodes of the graph: they have buttons.
  const others = $derived(items.filter(item => !job.nodes.some(node => node.id === item.id)));
</script>

{#snippet graph()}
  <JobGraph
    {job}
    selectedId={open ? selectedId : null}
    onSelectNode={onSelect}
    class="h-full"
  />
{/snippet}

<!-- The graph of the job in the whole width; the log of a clicked node opens beside it. -->
<div class="flex min-h-0 flex-1 flex-col gap-2">
  <div class="flex shrink-0 flex-wrap items-center gap-2">
    {#each others as item (item.id)}
      <button
        type="button"
        aria-pressed={open && item.id === selectedId}
        onclick={() => onSelect(item.id)}
        class={cn(
          buttonVariants({ variant: 'outline', size: 'sm' }),
          open && item.id === selectedId && 'border-primary bg-primary/10',
        )}
      >
        <StatusShape
          state={toStatusState(item.state)}
          label={t(getStatusConfig(item.state).label)}
          size={14}
        />
        {item.name}
      </button>
    {/each}
    <div class="ml-auto"><NodeViewSwitch {display} /></div>
  </div>

  {#if compact}
    <div class="relative min-h-0 flex-1">
      {@render graph()}
      {#if open}
        <div class="absolute inset-0 z-10">{@render panel()}</div>
      {/if}
    </div>
  {:else}
    <ResizablePaneGroup direction="horizontal" class="min-h-0 flex-1 overflow-visible!">
      <ResizablePane id="job-graph" order={1} minSize={25} class="min-w-0">
        {@render graph()}
      </ResizablePane>
      {#if open}
        <ResizableHandle aria-label={t(jobLogMessages.resizePanel)} class="mx-1.5" />
        <ResizablePane
          id="job-graph-log"
          order={2}
          defaultSize={45}
          minSize={30}
          class="min-w-0 overflow-visible!"
        >
          {@render panel()}
        </ResizablePane>
      {/if}
    </ResizablePaneGroup>
  {/if}
</div>
