<script lang="ts">
  import PlayIcon from '@lucide/svelte/icons/play';
  import { Handle, Position, type NodeProps } from '@xyflow/svelte';
  import { StatusShape } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { toStatusState } from '@shared/utils/job-status.utils.ts';
  import { getStatusConfig } from '@shared/utils/status-config.ts';
  import {
    JOB_NODE,
    runLookOf,
    type JobStartFlowNode,
  } from '@base/features/jobs/presentation/presenters/job-graph.presenter.ts';
  import { jobsMessages } from '@base/features/jobs/presentation/messages/jobs.messages.ts';
  import { getJobGraph, JOB_HANDLE } from './job-graph.context.ts';
  import RunningBorder from './RunningBorder.svelte';

  let { data }: NodeProps<JobStartFlowNode> = $props();

  const graph = getJobGraph();
  const config = $derived(getStatusConfig(data.status));
  const selected = $derived(graph.isSelected(null));
  const look = $derived(runLookOf(data.status));
</script>

<!-- The whole job, as the start node of the editor, in the colour of its run: a click opens the log of all the nodes. -->
<div
  class={cn(
    'relative rounded-[10px] border bg-card shadow-xs transition-[border-color,box-shadow] duration-150 hover:shadow-md',
    look
      ? cn(look.border, selected ? look.ring : look.halo)
      : cn('border-primary/45 hover:border-primary', selected && 'ring-[3px] ring-primary/20'),
  )}
  style="width: {JOB_NODE.startWidth}px;"
>
  {#if data.status === 'running'}
    <RunningBorder />
  {/if}
  <button
    type="button"
    aria-pressed={selected}
    class="nodrag nopan flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-left"
    onclick={() => graph.select(null)}
  >
    <span class="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary">
      <PlayIcon class="size-3.5 fill-primary-foreground text-primary-foreground" />
    </span>
    <span class="flex min-w-0 flex-1 flex-col">
      <span class="truncate text-[13px] leading-tight font-semibold">{t(jobsMessages.wholeJob)}</span>
      <span class="truncate text-[11px] text-muted-foreground">{t(config.label)}</span>
    </span>
    <StatusShape state={toStatusState(data.status)} label={t(config.label)} size={16} />
  </button>
  <Handle
    type="source"
    position={Position.Right}
    isConnectable={false}
    class={cn(JOB_HANDLE, look?.handle ?? 'border-primary!')}
  />
</div>
