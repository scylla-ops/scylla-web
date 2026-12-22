<script lang="ts">
  import { Tooltip, TooltipContent, TooltipTrigger } from '@scylla/ui/primitives';
  import { StatusBar, type StatusBarItem } from '@shared/presentation/ui';
  import { cn } from '@scylla/ui/utils';
  import { t } from '@scylla/ui/i18n';
  import {
    calculateExecutionDuration,
    formatDuration,
    formatTime,
  } from '@shared/utils/date-utils.ts';
  import { getStatusConfig } from '@shared/utils/status-config.ts';
  import type { JobNodeExecution } from '@base/features/jobs/domain/entities/job.entity.ts';
  import { jobsMessages } from '@base/features/jobs/presentation/messages/jobs.messages.ts';
  import { groupByStatus, nodeIdOf, shouldCollapse } from '@base/features/jobs/presentation/presenters/job-timeline.presenter.ts';

  interface Props {
    nodeExecutions: JobNodeExecution[];
    /** A grouped segment names no node: the caller falls back to the job. */
    onSelectNode?: (nodeId?: string) => void;
  }

  let { nodeExecutions, onSelectNode }: Props = $props();

  interface NodeItem extends StatusBarItem {
    node: JobNodeExecution;
  }

  const collapsed = $derived(shouldCollapse(nodeExecutions.length));

  const items = $derived.by((): NodeItem[] =>
    collapsed
      ? []
      : nodeExecutions.map((node, index) => {
          const nodeId = nodeIdOf(node, index);
          return {
            id: nodeId,
            status: node.state,
            node,
            label: t(jobsMessages.nodeLabel(nodeId)),
            onSelect: onSelectNode ? () => onSelectNode(nodeId) : undefined,
          };
        }),
  );

  const groups = $derived(collapsed ? groupByStatus(nodeExecutions) : []);
  const total = $derived(nodeExecutions.length);
  // 18 px, or an equal share of the row when it is too narrow. 2 px: the `gap-0.5` of the row.
  const groupMinWidth = $derived(
    `min(18px, calc((100% - ${(groups.length - 1) * 2}px) / ${groups.length}))`,
  );
</script>

<!-- One segment per node, or one per status past the threshold. -->
{#snippet nodeTooltip(item: NodeItem)}
  {@const duration = calculateExecutionDuration(item.node.startedAt, item.node.finishedAt)}
  <div class="text-xs">
    <p class="font-semibold">{item.node.id}</p>
    <p>{t(jobsMessages.nodeState(t(getStatusConfig(item.node.state).label)))}</p>
    {#if item.node.startedAt}
      <p>{t(jobsMessages.nodeStarted(formatTime(item.node.startedAt)))}</p>
    {/if}
    {#if item.node.finishedAt}
      <p>{t(jobsMessages.nodeFinished(formatTime(item.node.finishedAt)))}</p>
    {/if}
    {#if duration !== null}
      <p>{t(jobsMessages.nodeDuration(formatDuration(duration)))}</p>
    {/if}
  </div>
{/snippet}

{#if !collapsed}
  <StatusBar {items} tooltip={nodeTooltip} emptyLabel={t(jobsMessages.noNodes)} />
{:else}
  <!-- As the row of `StatusBar`: room for the ring of the first and the last group. -->
  <div
    class="-mx-1 flex h-6 w-[calc(100%+0.5rem)] items-center gap-0.5 overflow-x-clip px-1 py-1"
  >
    {#each groups as group (group.status)}
      {@const config = getStatusConfig(group.status)}
      {@const groupClass = cn(
        'h-full rounded-sm transition-all duration-150 relative flex items-center justify-center',
        config.barClassName,
        config.barHoverClassName,
        onSelectNode && 'cursor-pointer',
      )}
      <Tooltip delayDuration={100}>
        <TooltipTrigger>
          {#snippet child({ props })}
            {#if onSelectNode}
              <button
                type="button"
                aria-label={t(jobsMessages.groupLabel(group.count, t(config.label)))}
                {...props}
                onclick={event => {
                  (props.onclick as ((e: MouseEvent) => void) | undefined)?.(event);
                  event.stopPropagation();
                  onSelectNode();
                }}
                class={groupClass}
                style="width: {group.percent}%; min-width: {groupMinWidth}"
              >
                {#if group.percent > 8}
                  <span
                    class="text-[10px] font-semibold text-primary-foreground drop-shadow-sm select-none"
                  >
                    {group.count}
                  </span>
                {/if}
              </button>
            {:else}
              <div
                {...props}
                class={groupClass}
                style="width: {group.percent}%; min-width: {groupMinWidth}"
              >
                {#if group.percent > 8}
                  <span
                    class="text-[10px] font-semibold text-primary-foreground drop-shadow-sm select-none"
                  >
                    {group.count}
                  </span>
                {/if}
              </div>
            {/if}
          {/snippet}
        </TooltipTrigger>
        <TooltipContent side="top" class="text-xs p-3 shadow-lg">
          <div class="space-y-1">
            <p class="font-semibold capitalize">{t(config.label)}</p>
            <p>
              {t(jobsMessages.groupShare(group.count, total, Math.round(group.percent)))}
            </p>
            {#if group.count <= 8}
              <ul class="mt-1 space-y-0.5 text-muted-foreground">
                {#each group.nodes as node (node.id)}
                  <li>• {node.id}</li>
                {/each}
              </ul>
            {/if}
          </div>
        </TooltipContent>
      </Tooltip>
    {/each}
  </div>
{/if}
