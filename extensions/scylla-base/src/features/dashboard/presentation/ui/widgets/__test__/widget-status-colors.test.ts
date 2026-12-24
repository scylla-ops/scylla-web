import { beforeEach, describe, expect, it } from 'vitest';
import { contextStore } from '@platform/context';
import { render } from '@test/render.ts';
import type { DashboardPeriodState } from '@base/features/dashboard/presentation/ui/dashboard-period.state.svelte.ts';
import type { DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';
import RunsWidget from '../RunsWidget/RunsWidget.svelte';
import SuccessRateWidget from '../SuccessRateWidget/SuccessRateWidget.svelte';
import TimelineWidget from '../TimelineWidget/TimelineWidget.svelte';

const TONES = { Completed: 'passed', Failed: 'failed', Orphaned: 'skipped', Cancelled: 'canceled' };

const ready = (data: unknown) => ({ data, isPending: false, isError: false });
const figures = {
  created: 10,
  outcomes: { completed: 4, failed: 3, orphaned: 2, cancelled: 1 },
  p50Duration: 1,
  p95Duration: 2,
  p50Queue: 1,
  runTime: 1,
};
const at = new Date(Date.now() - 3_600_000).toISOString();
const widgets = {
  stats: ready({ buckets: [{ start: at, figures }], totals: figures, previous: null }),
  failingPipelines: ready({ groups: [] }),
  day: ready([]),
  dayJobs: ['completed', 'failed', 'orphaned', 'cancelled'].map(status => ({
    id: status,
    status,
    createdAt: at,
    finishedAt: at,
  })),
  liveJobs: [],
  pipelines: new Map(),
  canReadJobs: true,
} as unknown as DashboardWidgets;
const period = {
  period: { kind: '7d' },
  timeZone: 'UTC',
  rangeAt: () => ({ from: new Date(), to: null, bucket: 'day' }),
  bucketHref: () => null,
} as unknown as DashboardPeriodState;

/** The color beside each name of a legend. */
const legend = (): Record<string, string | undefined> =>
  Object.fromEntries(
    [...document.querySelectorAll<HTMLElement>('[data-slot="chart-dot"]')].map(dot => [
      dot.parentElement!.textContent.replace(/\d/g, '').trim(),
      dot.dataset.tone,
    ]),
  );
const segments = (): (string | undefined)[] =>
  [...document.querySelectorAll<HTMLElement>('[data-slot="chart-segment"]')].map(
    segment => segment.dataset.tone,
  );

beforeEach(() => {
  contextStore.setState({ workspace: { id: 'ws-1', name: 'Acme', slug: 'acme' } });
});

describe('the colors of the ends of the jobs', () => {
  it.each(['m', 'l'] as const)('are four in "Runs per day", in the legend and in the bars (%s)', size => {
    render(RunsWidget, { widgets, period, size });

    expect(legend()).toEqual(TONES);
    expect(segments()).toEqual(['passed', 'failed', 'skipped', 'canceled']);
  });

  it('are the same in "Success rate"', () => {
    render(SuccessRateWidget, { widgets, period, size: 'm' });

    expect(legend()).toEqual({ Completed: TONES.Completed, Failed: TONES.Failed, Orphaned: TONES.Orphaned });
    expect(segments()).toEqual(['passed', 'failed', 'skipped', 'canceled']);
  });

  it('are the same in "Last 24 hours", where each color has its name', () => {
    render(TimelineWidget, { widgets, size: 'm' });

    expect(legend()).toEqual(TONES);
    expect(segments().sort()).toEqual(Object.values(TONES).sort());
  });
});
