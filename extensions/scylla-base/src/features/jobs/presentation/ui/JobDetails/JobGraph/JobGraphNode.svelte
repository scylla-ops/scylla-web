<script lang="ts">
  import { Handle, Position, type NodeProps } from '@xyflow/svelte';
  import { StatusShape } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { KIND_TONES, nodeIcon } from '@shared/presentation/presenters/node-kind.presenter.ts';
  import { formatDuration } from '@shared/utils/date-utils.ts';
  import { toStatusState } from '@shared/utils/job-status.utils.ts';
  import { getStatusConfig } from '@shared/utils/status-config.ts';
  import {
    JOB_NODE,
    nodeCode,
    nodeKindOf,
    runLookOf,
    type JobFlowNode,
  } from '@base/features/jobs/presentation/presenters/job-graph.presenter.ts';
  import { jobsMessages } from '@base/features/jobs/presentation/messages/jobs.messages.ts';
  import { getJobGraph, JOB_HANDLE } from './job-graph.context.ts';
  import RunningBorder from './RunningBorder.svelte';

  let { id, data }: NodeProps<JobFlowNode> = $props();

  const graph = getJobGraph();
  const state = $derived(data.execution?.state ?? 'pending');
  const config = $derived(getStatusConfig(state));
  const notTaken = $derived(data.reason === 'not-taken');
  const statusText = $derived(notTaken ? t(jobsMessages.notTaken) : t(config.label));
  const kind = $derived(nodeKindOf(data.node));
  const Icon = $derived(nodeIcon(kind));
  const tone = $derived(KIND_TONES[kind]);
  const look = $derived(runLookOf(state));
  const duration = $derived(graph.durationOf(id));
  const code = $derived(nodeCode(data.node));
  const selected = $derived(graph.isSelected(id));
  const merge = $derived(kind === 'merge');
  const ports = $derived(data.outputs.filter(output => output.port));
  const handle = $derived(cn(JOB_HANDLE, look?.handle ?? (selected ? tone.handle : 'border-input!')));

  /** The rows of the ports end at the padding of the card (12 px): each handle is at its row. */
  const portTop = (row: number) =>
    `top: calc(100% - ${12 + (ports.length - row - 0.5) * JOB_NODE.portRow}px);`;
</script>

{#snippet shape()}
  <StatusShape state={toStatusState(state)} label={t(config.label)} size={16} />
{/snippet}

{#snippet icon(size: string, glyph: string)}
  <span class={cn('flex shrink-0 items-center justify-center', size, tone.tile, tone.text)}>
    <Icon class={glyph} />
  </span>
{/snippet}

<!--
  A card of the editor (a pill for a merge) in the colour of its run: green when the node passed, red
  when it failed, yellow with a light that turns while it runs; dashed and faded when the path did
  not reach it. The node is a button that opens the
  log; the handles stay outside it.
-->
<div
  class={cn(
    'relative border bg-card shadow-xs transition-[border-color,box-shadow] duration-150 hover:shadow-md',
    merge ? 'rounded-full' : 'rounded-[10px]',
    notTaken && 'border-dashed',
    look
      ? cn(look.border, selected ? look.ring : look.halo)
      : selected
        ? cn('ring-[3px]', tone.border, tone.ring)
        : 'hover:border-input',
  )}
  style={merge ? undefined : `width: ${JOB_NODE.width}px;`}
>
  {#if state === 'running'}
    <RunningBorder />
  {/if}
  <Handle type="target" position={Position.Left} isConnectable={false} class={handle} />
  <button
    type="button"
    aria-label={t(jobsMessages.openLogsOf(id, statusText))}
    aria-pressed={selected}
    class={cn(
      'nodrag nopan flex w-full cursor-pointer rounded-[inherit] text-left',
      merge ? 'items-center gap-2 py-1.5 pr-3 pl-1.5' : 'flex-col p-3',
      notTaken && 'opacity-60',
    )}
    onclick={() => graph.select(id)}
  >
    {#if merge}
      {@render icon('size-6 rounded-full', 'size-3.5')}
      <span class="max-w-32 truncate text-[12.5px] font-medium">{id}</span>
      {@render shape()}
    {:else}
      <span class="flex w-full items-center gap-2.5">
        {@render icon('size-7 rounded-lg', 'size-4')}
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="truncate text-[13px] leading-tight font-semibold">{id}</span>
          <span class="truncate text-[11px] text-muted-foreground tabular-nums">
            {statusText}{duration === null
              ? ''
              : ` · ${formatDuration(duration)}`}
          </span>
        </span>
        {@render shape()}
      </span>
      {#if code}
        <span class="mt-2 block w-full truncate rounded-md bg-muted px-2 py-1 font-mono text-[11.5px]">
          {code}
        </span>
      {/if}
      {#if ports.length}
        <span class={cn('flex w-full flex-col', kind === 'switch' && 'mt-2')}>
          {#each ports as output (output.port)}
            <span
              class={cn(
                'flex items-center justify-end font-mono text-[11px]',
                output.error && 'text-destructive',
                !output.error &&
                  (output.chosen ? 'font-semibold text-foreground' : 'text-muted-foreground'),
              )}
              style="height: {JOB_NODE.portRow}px;"
            >
              <span class="truncate">{output.port}</span>
            </span>
          {/each}
        </span>
      {/if}
    {/if}
  </button>
  {#each data.outputs as output (output.port ?? '')}
    <Handle
      type="source"
      id={output.port}
      position={Position.Right}
      isConnectable={false}
      class={cn(
        handle,
        output.error && 'border-status-failed! bg-status-failed!',
        output.chosen && 'border-status-passed! bg-status-passed!',
      )}
      style={output.port ? portTop(ports.indexOf(output)) : undefined}
    />
  {/each}
</div>
