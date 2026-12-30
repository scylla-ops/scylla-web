<script lang="ts">
  import { t } from '@scylla/ui/i18n';
  import { createCompactContainer } from '@scylla/ui/state';
  import type { JobEntity } from '@base/features/jobs/domain/entities/job.entity.ts';
  import { jobsMessages } from '@base/features/jobs/presentation/messages/jobs.messages.ts';
  import { jobLogMessages } from '@base/features/jobs/presentation/messages/job-log.messages.ts';
  import type { LogDisplay } from '@base/features/jobs/presentation/ui/jobs-log/log-display-settings.state.svelte.ts';
  import JobNodeRow from './JobNodeRow.svelte';
  import NodeViewSwitch from './NodeViewSwitch.svelte';
  import type { NodeItem } from './job-log-workspace.state.svelte.ts';

  interface Props {
    job: JobEntity;
    /** The whole job first, then its steps. */
    items: NodeItem[];
    selectedId: string | null;
    errorCount: (nodeId: string | null) => number;
    onSelect: (nodeId: string | null) => void;
    display: LogDisplay;
    /** The rail of the full screen: the rows only. */
    compact?: boolean;
  }

  let { job, items, selectedId, errorCount, onSelect, display, compact = false }: Props = $props();

  const [whole, ...steps] = $derived(items);

  /**
   * Below this width of the header row (its content box), the toggle shows its icons only: the
   * two labels in French ("Liste", "Graphe", 152 px) and the whole title ("Nœuds", 49 px) do
   * not fit beside it.
   */
  const LABELS_MIN_WIDTH_PX = 210;
  const header = createCompactContainer(LABELS_MIN_WIDTH_PX);
</script>

{#snippet row(item: NodeItem)}
  <JobNodeRow
    name={item.name}
    state={item.state}
    extras={item.extras}
    errorCount={errorCount(item.id)}
    duration={item.duration}
    bar={item.bar}
    selected={item.id === selectedId}
    {compact}
    onSelect={() => onSelect(item.id)}
  />
{/snippet}

<!-- The nodes of the job beside its log, with the timeline. -->
<div class="flex h-full min-h-0 flex-col gap-2">
  <!-- The pane does not clip: at its minimum width, the row clips the view toggle at the edge of
       the pane, so it does not paint over the handle and the log. -->
  <div
    {@attach header.measure}
    class="flex h-8 shrink-0 items-center justify-between gap-2 overflow-x-clip px-1"
  >
    <h2 class="truncate text-sm text-foreground">{t(jobLogMessages.nodes)}</h2>
    {#if !compact && job.nodes.length > 0}
      <NodeViewSwitch {display} iconOnly={header.isCompact} />
    {/if}
  </div>

  <nav
    aria-label={t(jobsMessages.nodeExecutions)}
    class="relative -m-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-1"
  >
    {@render row(whole)}
    <span aria-hidden="true" class="mx-2 my-1 h-px shrink-0 bg-border"></span>
    {#each steps as item (item.id)}
      {@render row(item)}
    {/each}
  </nav>
</div>
