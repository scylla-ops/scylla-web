<script lang="ts">
  import type { Snippet } from 'svelte';
  import GaugeIcon from '@lucide/svelte/icons/gauge';
  import { isOffline } from '@scylla/core-sdk';
  import { ChartLegendItem, ChartRing, ChartSegment, Widget, type LucideIcon, type WidgetSize } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { decidedJobs, successRate, successRateChange } from '@base/features/jobs';
  import { widgetMessages as messages } from '@base/features/dashboard/presentation/messages/widgets.messages.ts';
  import { rateMessages } from '@base/features/dashboard/presentation/messages/rate.messages.ts';
  import { periodMeta, rateChange, rateText } from '@base/features/dashboard/presentation/presenters/job-figures.presenter.ts';
  import { shortPeriod } from '@base/features/dashboard/presentation/presenters/view-figures.presenter.ts';
  import type { DashboardPeriodState } from '@base/features/dashboard/presentation/ui/dashboard-period.state.svelte.ts';
  import type { DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';
  import ChangeBadge from '../parts/ChangeBadge.svelte';
  import DayBars from '../parts/DayBars.svelte';
  import { viewPermissionName } from '@base/features/dashboard/presentation/presenters/permission-name.presenter.ts';
  import { linkMessages } from '@base/features/dashboard/presentation/messages/links.messages.ts';
  import { pipelineJobsLink } from '../widget-navigation.ts';
  import { outcomesData } from '@base/features/dashboard/presentation/presenters/chart-data.presenter.ts';
  import WidgetBody from '../parts/WidgetBody.svelte';
  import WidgetLink from '../parts/WidgetLink.svelte';

  interface Props {
    widgets: DashboardWidgets;
    period: DashboardPeriodState;
    size?: WidgetSize;
    /** The controls of the edit mode, over the card. */
    editing?: Snippet;
  }

  let { widgets, period, size = 's', editing }: Props = $props();

  const FAILURE_ROWS = 4;

  const stats = $derived(widgets.stats.data);
  const outcomes = $derived(stats?.totals.outcomes);
  const rate = $derived(outcomes ? successRate(outcomes) : null);
  const previous = $derived(stats?.previous?.outcomes ?? null);
  const change = $derived(outcomes && previous ? rateChange(successRateChange(outcomes, previous)) : null);
  const empty = $derived(!outcomes || (decidedJobs(outcomes) === 0 && outcomes.cancelled === 0));
  const timeZone = $derived(period.timeZone ?? 'UTC');
  const range = $derived(period.rangeAt());
  const chartData = $derived(
    stats && !empty && (size === 'm' || size === 'l') ? outcomesData(stats.buckets, range.bucket, timeZone) : undefined,
  );

  const failures = $derived(
    (widgets.failingPipelines.data?.groups ?? [])
      .map(group => ({
        id: group.id,
        name: widgets.pipelines.get(group.id)?.name ?? group.id.slice(-8),
        project: widgets.pipelines.get(group.id)?.projectName ?? '',
        count: group.figures.outcomes.failed + group.figures.outcomes.orphaned,
        link: pipelineJobsLink(widgets.pipelines.get(group.id)),
      }))
      .filter(row => row.count > 0)
      .slice(0, FAILURE_ROWS),
  );
  const mostFailures = $derived(Math.max(1, ...failures.map(row => row.count)));
</script>

<!-- `beside`: on the narrow grid, the value is at the right of a small ring. -->
{#snippet ring(className: string, valueClass: string, beside = false)}
  {#if outcomes}
    <div class={cn('relative shrink-0', beside && '@max-3xl/widgets:flex @max-3xl/widgets:items-center @max-3xl/widgets:gap-2')}>
      <ChartRing
        arcs={[
          { value: outcomes.completed, tone: 'passed' },
          { value: outcomes.failed, tone: 'failed' },
          { value: outcomes.orphaned, tone: 'skipped' },
        ]}
        total={decidedJobs(outcomes)}
        label={t(messages.successRateLabel(rateText(rate)))}
        class={className}
      />
      <span aria-hidden="true" class={cn(
          'pointer-events-none absolute inset-0 flex items-center justify-center font-display font-medium tabular-nums',
          beside && '@max-3xl/widgets:static',
          valueClass,
        )}>
        {rateText(rate)}
      </span>
    </div>
  {/if}
{/snippet}

{#snippet legend()}
  {#if outcomes}
    <div class={cn('flex min-w-0 flex-col gap-1', size === 's' && '@max-3xl/widgets:gap-0')}>
      <ChartLegendItem tone="passed" label={t(messages.completed)} value={outcomes.completed} />
      <ChartLegendItem tone="failed" label={t(messages.failed)} value={outcomes.failed} />
      <ChartLegendItem tone="skipped" label={t(messages.orphaned)} value={outcomes.orphaned} />
      {#if outcomes.cancelled > 0}
        <span class={cn('text-xs text-muted-foreground', size === 's' && '@max-3xl/widgets:sr-only')}>{t(rateMessages.cancelledApart(outcomes.cancelled))}</span>
      {/if}
    </div>
  {/if}
{/snippet}

{#snippet changeLine(textClass = '')}
  {#if change}
    <div class="flex items-center gap-2 text-xs text-muted-foreground">
      <ChangeBadge {change} />
      <span class={textClass}>{t(rateMessages.vsPrevious(periodMeta(period.period)))}</span>
    </div>
  {/if}
{/snippet}

{#snippet aside()}
  <span>{shortPeriod(period.period)}</span>
{/snippet}

{#snippet side()}
  {#if outcomes}
    <ChartRing
      arcs={[
        { value: outcomes.completed, tone: 'passed' },
        { value: outcomes.failed, tone: 'failed' },
        { value: outcomes.orphaned, tone: 'skipped' },
      ]}
      total={decidedJobs(outcomes)}
      label={t(messages.successRateLabel(rateText(rate)))}
      size="sm"
    />
  {/if}
{/snippet}

<Widget
  {size}
  {editing}
  title={t(messages.successRate)}
  shortTitle={t(messages.short.successRate)}
  icon={GaugeIcon as LucideIcon}
  meta={size === 'xs' ? undefined : periodMeta(period.period)}
  aside={size === 'xs' ? aside : undefined}
  data={chartData}
  side={empty ? undefined : side}
>
  <WidgetBody
    {size}
    retrySeconds={60}
    permission={viewPermissionName('jobs')}
    locked={!widgets.canReadJobs}
    loading={widgets.stats.isPending}
    error={isLoadFailed(widgets.stats)}
    offline={isOffline(widgets.stats)}
    onRetry={() => void widgets.stats.refetch()}
    {empty}
    emptyTitle={t(messages.noJobsInPeriod)}
    emptyText={t(messages.noJobsInPeriodText)}
  >
    {#if size === 'xs'}
      <p data-part="success-rate" class="flex h-7 flex-wrap items-center gap-x-2 overflow-hidden">
        <span class="font-display text-xl leading-7 font-medium whitespace-nowrap tabular-nums">{rateText(rate)}</span>
        <ChangeBadge {change} />
      </p>
    {:else if size === 's'}
      <div data-part="success-rate" class="flex min-h-0 flex-1 flex-col justify-between gap-2 @max-3xl:gap-1.5">
        <div class="@container/card">
          <div class="flex items-center gap-4 @3xl/widgets:@max-[13rem]/card:gap-3 @max-3xl/widgets:flex-col @max-3xl/widgets:items-start @max-3xl/widgets:gap-1.5">
            {@render ring('size-[100px] @3xl/widgets:@max-[13rem]/card:size-19 @max-3xl/widgets:size-9', 'text-2xl @3xl/widgets:@max-[13rem]/card:text-base @max-3xl/widgets:text-2xl', true)}
            {@render legend()}
          </div>
        </div>
        {@render changeLine('@max-3xl:sr-only')}
      </div>
    {:else if size === 'm'}
      <div data-part="success-rate" class="flex min-h-0 flex-1 gap-5">
        <div class="flex min-w-0 shrink-0 flex-col justify-between gap-2 @max-xl:shrink">
          <div class="flex items-center gap-4">
            {@render ring('size-[118px] @max-3xl:size-20', 'text-2xl @max-3xl:text-xl')}
            {@render legend()}
          </div>
          {@render changeLine()}
        </div>
        {#if stats}
          <DayBars class="flex-1 @max-xl:hidden" buckets={stats.buckets} bucket={range.bucket} {timeZone} endsNow={range.to === null} hrefOf={start => period.bucketHref(start, range.bucket)} />
        {/if}
      </div>
    {:else}
      <div data-part="success-rate" class="flex min-h-0 flex-1 flex-col gap-4">
        <!-- On the narrowest phone, the change goes under: the legend keeps its words. -->
        <div class="flex items-center gap-4 @max-xs:flex-wrap @max-xs:gap-x-3 @max-xs:gap-y-1.5">
          {@render ring('size-24', 'text-2xl')}
          {@render legend()}
          {#if change}
            <div class="ml-auto flex flex-col items-end gap-1 text-xs text-muted-foreground @max-xs:ml-0 @max-xs:w-full @max-xs:items-start">
              <ChangeBadge {change} />
              <span class="@max-xl:hidden">{t(rateMessages.vsPrevious(periodMeta(period.period)))}</span>
            </div>
          {/if}
        </div>
        {#if stats}
          <DayBars class="h-[116px] shrink-0 @max-xl:h-20" buckets={stats.buckets} bucket={range.bucket} {timeZone} endsNow={range.to === null} hrefOf={start => period.bucketHref(start, range.bucket)} />
        {/if}
        {#if failures.length > 0}
          <div class="flex flex-col gap-1.5">
            <p class="flex items-center text-xs text-muted-foreground">
              <span>{t(rateMessages.mostFailures)}</span>
              <span class="ml-auto">{t(rateMessages.failedOrphaned)}</span>
            </p>
            <ul class="flex flex-col gap-1">
              {#each failures as row (row.id)}
                <li class="flex h-5 items-center gap-3 @max-xl:nth-[n+3]:hidden">
                  <WidgetLink link={row.link} data-hint={t(linkMessages.openJobs)} class="flex w-[170px] shrink-0 items-baseline gap-1.5 truncate">
                    <span class="truncate text-sm font-medium">{row.name}</span>
                    <span class="truncate text-xs text-muted-foreground">{row.project}</span>
                  </WidgetLink>
                  <span class="flex h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <ChartSegment tone="failed" class="h-full rounded-full" style="width: {(row.count / mostFailures) * 100}%" />
                  </span>
                  <span class="w-6 shrink-0 text-right text-sm font-medium tabular-nums">{row.count}</span>
                </li>
              {/each}
            </ul>
          </div>
        {/if}
      </div>
    {/if}
  </WidgetBody>
</Widget>
