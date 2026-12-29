<script lang="ts">
  import XIcon from '@lucide/svelte/icons/x';
  import { Panel } from '@xyflow/svelte';
  import type { Snippet } from 'svelte';
  import { enter, StatusShape } from '@scylla/ui';
  import {
    Button,
    ResizableHandle,
    ResizablePane,
    ResizablePaneGroup,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { KIND_TONES, nodeIcon } from '@shared/presentation/presenters/node-kind.presenter.ts';
  import { toStatusState } from '@shared/utils/job-status.utils.ts';
  import { getStatusConfig } from '@shared/utils/status-config.ts';
  import type { JobEntity } from '@base/features/jobs/domain/entities/job.entity.ts';
  import { jobLogMessages } from '@base/features/jobs/presentation/messages/job-log.messages.ts';
  import {
    nodeKindLabel,
    nodeKindOf,
  } from '@base/features/jobs/presentation/presenters/job-graph.presenter.ts';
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
    onClose: () => void;
    display: LogDisplay;
    /** Under the split width: the panel goes under the canvas. */
    stacked: boolean;
    log: Snippet;
  }

  let { job, items, selectedId, open, onSelect, onClose, display, stacked, log }: Props = $props();

  // The checkout and the runner are not nodes of the pipeline: they have buttons on the canvas.
  const others = $derived(
    items.filter(item => item.id !== null && !job.nodes.some(node => node.id === item.id)),
  );
  const selected = $derived(items.find(item => item.id === selectedId) ?? items[0]);
  const node = $derived(job.nodes.find(({ id }) => id === selectedId));
</script>

<!--
  The canvas of the editor and its side panel, in one frame: a click on a node opens its log in the
  panel, right of the canvas or under it. Paneforge keeps the size of the panel in
  `paneforge:scylla.job.graph-log` (tracker registry).
-->
<div class="min-h-0 flex-1 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
  <ResizablePaneGroup
    direction={stacked ? 'vertical' : 'horizontal'}
    autoSaveId="scylla.job.graph-log"
  >
    <ResizablePane id="job-graph" order={1} class="min-w-0">
      <JobGraph
        {job}
        selectedId={open ? selectedId : undefined}
        onSelectNode={onSelect}
        durationOf={id => items.find(item => item.id === id)?.duration ?? null}
        onPaneClick={() => {
          if (open) onClose();
        }}
      >
        {#if others.length}
          <Panel
            position="top-left"
            class="m-3! flex items-center gap-1 rounded-[10px] border bg-card p-1 shadow-xs"
          >
            {#each others as item (item.id)}
              {@const pressed = open && item.id === selectedId}
              <Button
                variant={pressed ? 'secondary' : 'ghost'}
                size="sm"
                class="h-7"
                aria-pressed={pressed}
                onclick={() => onSelect(item.id)}
              >
                <StatusShape
                  state={toStatusState(item.state)}
                  label={t(getStatusConfig(item.state).label)}
                  size={14}
                />
                {item.name}
              </Button>
            {/each}
          </Panel>
        {/if}
        <Panel position="top-right" class="m-3! rounded-[10px] border bg-card p-1 shadow-xs">
          <NodeViewSwitch {display} />
        </Panel>
      </JobGraph>
    </ResizablePane>
    {#if open}
      <ResizableHandle aria-label={t(jobLogMessages.resizePanel)} />
      <!-- Built again when it goes under the canvas: paneforge saves one layout for each place. -->
      {#key stacked}
        <ResizablePane
          id="job-graph-log"
          order={2}
          defaultSize={stacked ? 60 : 45}
          minSize={stacked ? 35 : 28}
          maxSize={stacked ? 80 : 70}
          class="min-w-0"
        >
          <aside class="flex h-full flex-col bg-card" in:enter>
            <header class="flex shrink-0 items-center gap-2.5 px-4 pt-3.5 pb-2">
              {#if node}
                {@const kind = nodeKindOf(node)}
                {@const Icon = nodeIcon(kind)}
                <span
                  class={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-lg',
                    KIND_TONES[kind].tile,
                    KIND_TONES[kind].text,
                  )}
                >
                  <Icon class="size-4" />
                </span>
              {/if}
              <div class="min-w-0 flex-1">
                <h2 class="truncate text-sm leading-tight">{selected.name}</h2>
                <p class="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <StatusShape
                    state={toStatusState(selected.state)}
                    label={t(getStatusConfig(selected.state).label)}
                    size={12}
                  />
                  {[node && nodeKindLabel(node), t(getStatusConfig(selected.state).label)]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t(jobLogMessages.closeLog)}
                onclick={onClose}
              >
                <XIcon class="size-4" />
              </Button>
            </header>
            <div class="min-h-0 flex-1">{@render log()}</div>
          </aside>
        </ResizablePane>
      {/key}
    {/if}
  </ResizablePaneGroup>
</div>
