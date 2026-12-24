<script lang="ts">
  import ChartColumnIcon from '@lucide/svelte/icons/chart-column';
  import {
    EmptyState,
    enter,
    ErrorState,
    exit,
    MORPH_BOX_CLASS,
    morphHeight,
    SegmentedControl,
    type EmptyStateAction,
    type SegmentedOption,
  } from '@scylla/ui';
  import { Button, Card, Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { formatUtcDay } from '@shared/utils/date-utils.ts';
  import { endedJobs } from '@base/features/apps/domain/structs/runner-stats.struct.ts';
  import {
    PERIOD_PRESETS,
    type PeriodPreset,
  } from '@base/features/apps/domain/structs/stats-period.struct.ts';
  import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';
  import type { RunnerStatsView } from '../runner-stats.state.svelte.ts';
  import RunnerStatsRow from '../RunnerStatsRow.svelte';
  import RunnerTimeline from '../RunnerTimeline/RunnerTimeline.svelte';
  import JobsPerDay from '../JobsPerDay/JobsPerDay.svelte';

  interface Props {
    stats: RunnerStatsView;
    /** The start of the newest job, if any. */
    lastRunAt: string | null | undefined;
    /** Opens the Jobs tab. */
    onShowJobs: () => void;
    /** The next step of a runner with no ended job. */
    emptyAction?: EmptyStateAction;
  }

  let { stats, lastRunAt, onShowJobs, emptyAction }: Props = $props();

  const PRESET_LABELS = {
    '7d': messages.preset7d,
    '30d': messages.preset30d,
    '90d': messages.preset90d,
    all: messages.presetAll,
  };

  const presets = $derived(
    PERIOD_PRESETS.map(
      (value): SegmentedOption<PeriodPreset | ''> => ({ value, label: t(PRESET_LABELS[value]) }),
    ),
  );
  const timeline = $derived(stats.timeline);
  const total = $derived(timeline?.stats ? endedJobs(timeline.stats.outcomes) : 0);
</script>

{#if stats.level === 'none'}
  <!-- No ended job: one short block, with the next step. -->
  <Card class="py-0">
    <EmptyState
      size="compact"
      titleTag="h2"
      icon={ChartColumnIcon}
      title={t(messages.noActivity)}
      description={t(messages.noActivityBody)}
      action={emptyAction}
    />
  </Card>
{:else if stats.timelineFailure}
  <Card class="py-0"><ErrorState size="compact" {...stats.timelineFailure} /></Card>
{:else if timeline && !timeline.stats}
  <Skeleton class="h-[30rem] w-full rounded-xl" />
{:else if timeline && stats.level === 'line'}
  <!-- A runner that joined today: a chart of one day says nothing. -->
  <Card class="flex-row flex-wrap items-center justify-between gap-3 px-6 py-4">
    <p class="text-sm">{t(messages.activityToday(total))}</p>
    <Button variant="outline" size="sm" onclick={onShowJobs}>
      {t(messages.seeJobs(total))}
    </Button>
  </Card>
{:else if timeline}
  <Card class="gap-5 px-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex min-w-0 flex-col gap-0.5">
        <h2 class="text-base">{t(messages.activityTab)}</h2>
        <p class="text-xs text-muted-foreground">
          {stats.level === 'timeline'
            ? t(messages.timelineSince(formatUtcDay(timeline.bounds.from), total))
            : t(messages.activityShort(formatUtcDay(timeline.bounds.from)))}
        </p>
      </div>
      {#if stats.level === 'timeline'}
        <SegmentedControl
          size="sm"
          value={timeline.preset ?? ''}
          options={presets}
          onChange={value => value && stats.choose(value)}
          aria-label={t(messages.period)}
        />
      {/if}
    </div>
    {#if stats.level === 'timeline' && timeline.stats}
      <RunnerTimeline
        bounds={timeline.bounds}
        stats={timeline.stats}
        period={stats.period}
        today={stats.today}
        disabled={stats.disabled}
        onChoose={stats.choose}
      />
    {/if}
    <div class={MORPH_BOX_CLASS} {@attach morphHeight}>
      {#if stats.periodFailure}
        <div out:exit><ErrorState size="compact" {...stats.periodFailure} /></div>
      {:else}
        <div class="flex flex-col gap-5" in:enter out:exit>
          <RunnerStatsRow stats={stats.stats} {lastRunAt} period={stats.period} today={stats.today} />
          <JobsPerDay
            stats={stats.stats}
            period={stats.period}
            today={stats.today}
            joined={stats.joined}
            disabled={stats.disabled}
            never={stats.never}
            withTimeline={stats.level === 'timeline'}
          />
        </div>
      {/if}
    </div>
  </Card>
{/if}
