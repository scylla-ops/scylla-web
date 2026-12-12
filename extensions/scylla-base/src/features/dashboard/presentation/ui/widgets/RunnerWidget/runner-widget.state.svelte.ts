import { createQuery } from '@scylla/core-sdk';
import { appQueries } from '@base/features/apps';
import { successRate } from '@base/features/jobs';
import { runnerMetricsQueries } from '@base/features/dashboard/presentation/runner-metrics.queries.ts';
import {
  runnerLoad,
  runnerSlots,
  hostFacts,
  loadBars,
  recentRuns,
} from '@base/features/dashboard/presentation/presenters/runner-widget.presenter.ts';
import { durationText, rateText } from '@base/features/dashboard/presentation/presenters/job-figures.presenter.ts';
import { currentInstant } from '@base/features/dashboard/presentation/presenters/zoned-day.presenter.ts';
import { liveJobs } from '@base/features/dashboard/presentation/presenters/widget-rows.presenter.ts';
import type { DashboardPeriodState } from '@base/features/dashboard/presentation/ui/dashboard-period.state.svelte.ts';
import type { DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';

const RECENT_JOBS = 20;

const utcDay = (instant: Date): string => instant.toISOString().slice(0, 10);

export const createRunnerWidget = (
  widgets: () => DashboardWidgets,
  period: () => DashboardPeriodState,
  target: () => string | undefined,
) => {
  const workspaceId = $derived(widgets().workspaceId ?? '');
  const runnerId = $derived(target() ?? '');
  const runner = $derived(runnerId ? widgets().runners.data?.find(item => item.id === runnerId) : undefined);
  const days = $derived.by(() => {
    const range = period().rangeAt();
    return { from: utcDay(range.from), to: utcDay(range.to ?? currentInstant()) };
  });

  const stats = createQuery(() => appQueries.runnerStatsOf(runnerId, workspaceId, days));
  const jobs = createQuery(() => appQueries.jobs(workspaceId, runnerId, !!runner && widgets().canReadJobs));
  const metrics = createQuery(() => runnerMetricsQueries.lastDay(runnerId || null, !!runner));

  const slots = $derived(runner ? runnerSlots(runner) : []);
  const busy = $derived(slots.filter(state => state === 'busy').length);
  const load = $derived(runner ? runnerLoad(runner) : { cpu: null, ram: null });
  const bars = $derived(loadBars(metrics.data?.buckets ?? [], runner?.host?.totalMemoryMb));
  const running = $derived(
    liveJobs((widgets().live.data ?? []).filter(job => job.runnerId === runnerId), widgets().pipelines, currentInstant().getTime()).running,
  );
  const figures = $derived.by(() => {
    const data = stats.data;
    if (!data) return null;
    const { completed, failed, cancelled, orphaned } = data.outcomes;
    return {
      jobs: completed + failed + cancelled + orphaned,
      success: rateText(successRate(data.outcomes)),
      median: durationText(data.medianMs === null ? null : data.medianMs / 1000),
      p95: durationText(data.p95Ms === null ? null : data.p95Ms / 1000),
    };
  });

  return {
    get runner() {
      return runner;
    },
    get unset() {
      return !runnerId;
    },
    get gone() {
      return !!runnerId && widgets().runners.isSuccess && !runner;
    },
    get slots() {
      return slots;
    },
    get busy() {
      return busy;
    },
    get load() {
      return load;
    },
    get bars() {
      return bars;
    },
    get running() {
      return running;
    },
    get figures() {
      return figures;
    },
    get facts() {
      return hostFacts(runner?.host ?? null);
    },
    get recent() {
      return recentRuns(jobs.data ?? [], RECENT_JOBS, widgets().pipelines);
    },
  };
};
