<script lang="ts">
  import type { Snippet } from 'svelte';
  import GitBranchIcon from '@lucide/svelte/icons/git-branch';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import { scyllaNavigate } from '@platform/context';
  import { isOffline } from '@scylla/core-sdk';
  import { ChartDot, ChartLegendItem, ChartSegment, Widget, type LucideIcon, type WidgetSize } from '@scylla/ui';
  import { Button } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { JobRunMark } from '@shared/presentation/ui';
  import { isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { widgetMessages } from '@base/features/dashboard/presentation/messages/widgets.messages.ts';
  import { pipelinesMessages as messages } from '@base/features/dashboard/presentation/messages/pipelines.messages.ts';
  import { pipelineRows, type PipelineRow } from '@base/features/dashboard/presentation/presenters/widget-rows.presenter.ts';
  import { PIPELINE_RUNS, type DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';
  import { firstPipelineLink, jobMarkLink, pipelineJobsLink } from '../widget-navigation.ts';
  import { viewPermissionName } from '@base/features/dashboard/presentation/presenters/permission-name.presenter.ts';
  import { linkMessages } from '@base/features/dashboard/presentation/messages/links.messages.ts';
  import { createFittingRows } from '../parts/fitting-rows.state.svelte.ts';
  import WidgetBody from '../parts/WidgetBody.svelte';
  import WidgetLink from '../parts/WidgetLink.svelte';
  import PipelineTable from './PipelineTable.svelte';
  import PipelinesSheet from './PipelinesSheet.svelte';

  interface Props {
    widgets: DashboardWidgets;
    timeZone?: string;
    size?: WidgetSize;
    /** The controls of the edit mode, over the card. */
    editing?: Snippet;
  }

  let { widgets, timeZone = 'UTC', size = 'm', editing }: Props = $props();

  const ROWS: Readonly<Record<WidgetSize, number>> = { xs: 0, s: 3, m: 5, l: 10 };
  const DOTS = 12;
  const SMALL_RUNS = 10;

  const rows = $derived(pipelineRows(widgets.pipelineItems, PIPELINE_RUNS, timeZone));
  const green = $derived(widgets.pipelineItems.filter(item => item.health === 'green').length);
  const failing = $derived(rows.filter(row => row.tone === 'failed').slice(0, ROWS.s));
  const shown = $derived(rows.slice(0, ROWS[size]));
  // The header has 22 px: the last row can take 8 px of the padding of the card.
  const fitting = createFittingRows({ height: 26, gap: 0, header: 14 });
  const addFirst = $derived(firstPipelineLink(widgets.projectIds[0]));

  let sheetOpen = $state(false);

  const dotTone = (row: PipelineRow) => (row.tone === 'running' ? 'warning' : row.tone);
</script>

{#snippet aside()}
  {#if rows.length > 0}<span>{t(messages.greenOf(green, rows.length))}</span>{/if}
{/snippet}

<Widget
  {size}
  {editing}
  title={t(widgetMessages.pipelines)}
  icon={GitBranchIcon as LucideIcon}
  meta={size === 'xs' ? undefined : t(messages.failingFirst)}
  aside={size === 'm' || size === 'l' ? aside : undefined}
>
  <WidgetBody
    {size}
    retrySeconds={30}
    permission={viewPermissionName('pipelines')}
    locked={!widgets.canReadPipelines}
    loading={widgets.summaries.isPending}
    error={isLoadFailed(widgets.summaries)}
    offline={isOffline(widgets.summaries)}
    onRetry={() => void widgets.summaries.refetch()}
    empty={rows.length === 0}
    emptyTitle={t(widgetMessages.noPipelinesYet)}
    emptyText={t(widgetMessages.noPipelinesYetText)}
    emptyAction={addFirst
      ? { label: addFirst.label, icon: PlusIcon, onSelect: () => scyllaNavigate.navigate(addFirst.href) }
      : undefined}
  >
    {#if size === 'xs'}
      <div data-part="pipelines" class="flex h-7 min-w-0 items-center gap-1.5">
        <span class="font-display text-xl font-medium tabular-nums">{green}/{rows.length}</span>
        <span class="text-xs whitespace-nowrap text-muted-foreground">{t(messages.green)}</span>
        <!-- A dot with no room goes to a second line, which does not show. -->
        <span class="ml-auto flex h-2 min-w-0 flex-wrap justify-end gap-1 overflow-hidden" aria-hidden="true">
          {#each rows.slice(0, DOTS) as row (row.id)}<ChartDot tone={dotTone(row)} />{/each}
        </span>
      </div>
    {:else if size === 's'}
      <div data-part="pipelines" class="flex min-h-0 flex-col gap-2">
        <p class="flex items-baseline gap-1.5">
          <span class="font-display text-3xl leading-10 font-medium tabular-nums">{green}</span>
          <span class="text-base text-muted-foreground">{t(messages.ofGreen(rows.length))}</span>
        </p>
        <ul class="flex flex-col gap-1.5">
          {#each failing as row (row.id)}
            <li class="flex h-5 min-w-0 items-center gap-2">
              <ChartDot tone={dotTone(row)} />
              <WidgetLink link={pipelineJobsLink(row)} data-hint={t(linkMessages.openJobs)} class="min-w-0 flex-1 truncate text-sm font-medium">
                {row.name}
              </WidgetLink>
              <span class="flex h-3 shrink-0 gap-0.5" role="group" aria-label={t(messages.lastRuns(SMALL_RUNS))}>
                {#each row.runs.slice(-SMALL_RUNS) as mark (mark.jobId)}
                  <JobRunMark run={mark.run} duration={mark.seconds} class="h-full w-[5px] rounded-[1px]" {...jobMarkLink(mark)}>
                    <ChartSegment tone={mark.tone} class="size-full rounded-[1px]" />
                  </JobRunMark>
                {/each}
              </span>
              <span class="w-10 shrink-0 text-right text-xs font-medium tabular-nums">{row.rate}</span>
            </li>
          {:else}
            <li class="text-xs text-muted-foreground">{t(messages.allGreen)}</li>
          {/each}
        </ul>
      </div>
    {:else}
      <div data-part="pipelines" class="flex min-h-0 flex-1 flex-col">
        <div class="min-h-0 flex-1" {@attach fitting.attach}>
          <PipelineTable rows={shown.slice(0, fitting.of(shown.length))} />
        </div>
        {#if size === 'l'}
          <div class="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2">
            <ChartLegendItem tone="passed" label={t(messages.green)} />
            <ChartLegendItem tone="failed" label={t(messages.red)} />
            <ChartLegendItem tone="warning" label={t(messages.runningNow)} />
            <ChartLegendItem tone="queued" label={t(messages.pendingNow)} />
            {#if rows.length > shown.length}
              <Button variant="ghost" size="xs" class="ml-auto text-primary" onclick={() => (sheetOpen = true)}>
                {t(messages.seeAll(rows.length))}
              </Button>
            {/if}
          </div>
        {/if}
      </div>
    {/if}
  </WidgetBody>
</Widget>

<PipelinesSheet open={sheetOpen} {rows} {green} onClose={() => (sheetOpen = false)} />
