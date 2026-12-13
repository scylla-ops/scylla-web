<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import type { RunnerStats } from '@base/features/apps/domain/structs/runner-stats.struct.ts';
  import type { Day, StatsPeriod } from '@base/features/apps/domain/structs/stats-period.struct.ts';
  import { jobsCardText } from '@base/features/apps/presentation/presenters/jobs-card.presenter.ts';
  import { jobsChart } from '@base/features/apps/presentation/presenters/jobs-chart.presenter.ts';
  import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';
  import { JOB_SERIES } from '../job-series.registry.ts';
  import JobsChart from './JobsChart.svelte';

  interface Props {
    /** `undefined` while it loads. */
    stats: RunnerStats | undefined;
    period: StatsPeriod;
    today: Day;
    /** The day of the creation of the runner. */
    joined: Day;
    /** The day that the runner was disabled. */
    disabled: Day | null;
    /** The runner never connected. */
    never: boolean;
    /** The page shows a timeline, with a window that the user can drag. */
    withTimeline: boolean;
  }

  let { stats, period, today, joined, disabled, never, withTimeline }: Props = $props();
  const titleId = $props.id();

  const chart = $derived(jobsChart({ period, days: stats?.days ?? [], joined, disabled }));
  const text = $derived(
    jobsCardText({ stats, chart, period, today, disabled, never, withTimeline }),
  );
  const legend = $derived(JOB_SERIES.filter(series => (stats?.outcomes[series.key] ?? 0) > 0));
</script>

<!-- The chart of the activity card: the title, the line under it, the bars and their legend. -->
<section class="flex flex-col gap-4" aria-labelledby={titleId}>
  <div class="flex flex-col gap-0.5">
    <h3 id={titleId} class="text-sm">
      {t(chart.unit === 'week' ? messages.jobsPerWeek : messages.jobsPerDay)}
    </h3>
    <p class="text-xs text-muted-foreground">{text.summary}</p>
  </div>
  {#if stats}
    <JobsChart {chart} zones={text.zones} {today} label={text.label} />
  {:else}
    <Skeleton class="min-h-40 w-full flex-1" />
  {/if}
  {#if legend.length > 0}
    <ul class="flex flex-wrap items-center gap-4 text-xs">
      {#each legend as series (series.key)}
        <li class="flex items-center gap-1.5">
          <span class="size-2 rounded-full {series.color}" aria-hidden="true"></span>
          {t(series.label)}
          <span class="text-muted-foreground tabular-nums">{stats?.outcomes[series.key]}</span>
        </li>
      {/each}
    </ul>
  {/if}
  {#if text.note}
    <p class="text-xs text-muted-foreground">{text.note}</p>
  {/if}
</section>
