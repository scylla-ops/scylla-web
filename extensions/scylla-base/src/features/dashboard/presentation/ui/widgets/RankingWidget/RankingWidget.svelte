<script lang="ts">
  import type { Snippet } from 'svelte';
  import ArrowDownRightIcon from '@lucide/svelte/icons/arrow-down-right';
  import ArrowUpRightIcon from '@lucide/svelte/icons/arrow-up-right';
  import ListOrderedIcon from '@lucide/svelte/icons/list-ordered';
  import MinusIcon from '@lucide/svelte/icons/minus';
  import { isOffline } from '@scylla/core-sdk';
  import { ChartSegment, Widget, type ChartTone, type LucideIcon, type WidgetSize } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { widgetMessages } from '@base/features/dashboard/presentation/messages/widgets.messages.ts';
  import { rankingMessages as messages } from '@base/features/dashboard/presentation/messages/ranking.messages.ts';
  import { periodMeta } from '@base/features/dashboard/presentation/presenters/job-figures.presenter.ts';
  import type { RankingMetric, RankingRow } from '@base/features/dashboard/presentation/presenters/ranking.presenter.ts';
  import type { DashboardPeriodState } from '@base/features/dashboard/presentation/ui/dashboard-period.state.svelte.ts';
  import type { DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';
  import { linkMessages } from '@base/features/dashboard/presentation/messages/links.messages.ts';
  import { pipelineJobsLink } from '../widget-navigation.ts';
  import WidgetBody from '../parts/WidgetBody.svelte';
  import WidgetLink from '../parts/WidgetLink.svelte';
  import { createRanking } from './ranking.state.svelte.ts';

  interface Props {
    widgets: DashboardWidgets;
    period: DashboardPeriodState;
    metric: RankingMetric;
    size?: WidgetSize;
    editing?: Snippet;
  }

  let { widgets, period, metric, size = 'm', editing }: Props = $props();

  const ROWS: Readonly<Record<WidgetSize, number>> = { xs: 1, s: 4, m: 5, l: 10 };
  /** The color is in the arrow: the text of a change stays neutral. */
  const CHANGE_TONES = { good: 'text-success', bad: 'text-status-failed', neutral: 'text-muted-foreground' };
  const CHANGE_ICONS = { up: ArrowUpRightIcon, down: ArrowDownRightIcon, flat: MinusIcon };

  const ranking = createRanking(() => widgets, () => metric);
  const shown = $derived(ranking.rows.slice(0, ROWS[size]));
  /** "No failure" is a health sentence: it does not come from old data. */
  const allClear = $derived(metric === 'failing' && ranking.rows.length === 0);
  const tone = $derived<ChartTone>(metric === 'slowest' ? 'passed' : 'failed');
  const unit = $derived(metric === 'slowest' ? t(messages.p50) : t(messages.failed));
  const meta = $derived(
    metric === 'slowest' ? t(messages.p50Of(periodMeta(period.period))) : t(messages.failedOf(periodMeta(period.period))),
  );
</script>

{#snippet bar(row: RankingRow, className: string)}
  <span class={cn('flex h-1.5 overflow-hidden rounded-full bg-muted', className)} aria-hidden="true">
    <ChartSegment {tone} class="h-full rounded-full" style="width: {Math.max(2, row.bar)}%" />
  </span>
{/snippet}

{#snippet name(row: RankingRow, className: string)}
  <WidgetLink link={pipelineJobsLink(widgets.pipelines.get(row.id))} data-hint={t(linkMessages.openJobs)} class={cn('min-w-0 truncate text-sm font-medium', className)}>
    {row.name}
  </WidgetLink>
{/snippet}

{#snippet aside()}
  {#if ranking.rows.length > 0}
    <span>{t(messages.pipelines(ranking.rows.length))}</span>
  {/if}
{/snippet}

<Widget
  {size}
  {editing}
  title={metric === 'slowest' ? t(messages.slowest) : t(messages.failing)}
  shortTitle={t(metric === 'slowest' ? widgetMessages.short.slowest : widgetMessages.short.failing)}
  icon={ListOrderedIcon as LucideIcon}
  meta={size === 'm' || size === 'l' ? meta : size === 's' ? unit : undefined}
  aside={size === 'm' || size === 'l' ? aside : undefined}
>
  <WidgetBody
    {size}
    locked={!widgets.canReadJobs}
    loading={ranking.stats.isPending}
    error={isLoadFailed(ranking.stats) || (ranking.stats.isError && allClear)}
    offline={isOffline(ranking.stats)}
    onRetry={() => void ranking.stats.refetch()}
    empty={ranking.rows.length === 0}
    emptyKind={metric === 'failing' ? 'all-clear' : 'empty'}
    emptyTitle={metric === 'slowest' ? t(messages.empty) : t(messages.noFailure)}
    emptyText={metric === 'slowest' ? t(messages.emptyText) : t(messages.noFailureText)}
  >
    {#if size === 'xs'}
      {@const row = shown[0]}
      <div data-part="ranking" class="flex h-7 min-w-0 items-center gap-2">
        {@render name(row, 'flex-1 text-base')}
        <span class="shrink-0 font-mono text-sm tabular-nums @max-3xl:font-sans @max-3xl:text-xs">{row.value}</span>
      </div>
    {:else if size === 's'}
      <ol data-part="ranking" class="flex min-h-0 flex-col gap-2.5">
        {#each shown as row (row.id)}
          <!-- One narrow column has room for three. -->
          <li class="flex flex-col gap-1 @max-3xl:nth-[n+4]:hidden">
            <span class="flex min-w-0 items-baseline gap-2">
              {@render name(row, 'flex-1')}
              <span class="shrink-0 font-mono text-sm tabular-nums @max-3xl:font-sans @max-3xl:text-xs">{row.value}</span>
            </span>
            {@render bar(row, 'w-full')}
          </li>
        {/each}
      </ol>
    {:else}
      <ol data-part="ranking" class="flex min-h-0 flex-col gap-1">
        {#each shown as row (row.id)}
          <li class="flex h-7 min-w-0 items-center gap-3">
            <span class="w-4 shrink-0 text-xs text-muted-foreground tabular-nums">{row.rank}</span>
            {@render name(row, 'w-[30%] shrink-0 @max-md:w-auto @max-md:shrink @max-md:grow')}
            {@render bar(row, 'min-w-8 flex-1 @max-md:hidden')}
            <span class="min-w-16 shrink-0 whitespace-nowrap text-right font-mono text-sm tabular-nums">{row.value}</span>
            <span class="flex w-16 shrink-0 items-center justify-end gap-0.5 text-xs whitespace-nowrap tabular-nums">
              {#if row.change}
                {@const ChangeIcon = CHANGE_ICONS[row.change.direction]}
                <ChangeIcon aria-hidden="true" class={cn('size-3 shrink-0', CHANGE_TONES[row.change.tone])} />{row.change.label}
              {/if}
            </span>
          </li>
        {/each}
      </ol>
    {/if}
  </WidgetBody>
</Widget>
