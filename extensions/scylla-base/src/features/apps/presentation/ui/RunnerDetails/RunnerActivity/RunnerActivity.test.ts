import { describe, it, expect, vi } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { leaves } from '@test/layout.ts';
import { render } from '@test/render.ts';
import type { RunnerStatsView } from '../runner-stats.state.svelte.ts';
import RunnerActivity from './RunnerActivity.svelte';

const TODAY = '2026-11-09';
const outcomes = { completed: 12, failed: 0, cancelled: 0, orphaned: 0 };
const figures = {
  runnerId: 'runner-1',
  outcomes,
  medianMs: 1000,
  p95Ms: 2000,
  days: [{ day: `${TODAY}T00:00:00.000Z`, outcomes }],
};
const bounds = { from: '2026-07-14', to: TODAY };

const view = (patch: Partial<RunnerStatsView> = {}): RunnerStatsView => ({
  timeline: { bounds, stats: figures, preset: '30d' },
  timelineFailure: undefined,
  level: 'timeline',
  period: { from: '2026-10-11', to: TODAY },
  stats: figures,
  periodFailure: undefined,
  today: TODAY,
  joined: '2026-07-14',
  disabled: null,
  never: false,
  choose: vi.fn(),
  ...patch,
});
const failure = (retrying = false) => ({
  message: "Can't reach the server. Try again in a moment.",
  retrying,
  onRetry: vi.fn(),
});
const props = (stats: RunnerStatsView) => ({ stats, lastRunAt: null, onShowJobs: vi.fn() });

describe('RunnerActivity', () => {
  it('shows the failure of the timeline with a retry, not a runner with no ended job', async () => {
    const failed = failure();
    const timeline = { bounds, stats: undefined, preset: '30d' as const };
    const { rerender } = render(
      RunnerActivity,
      props(view({ timeline, timelineFailure: failed, stats: undefined })),
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveAttribute('data-size', 'compact');
    expect(within(alert).getByText("Can't reach the server. Try again in a moment.")).toBeInTheDocument();
    expect(screen.queryByText('No ended job yet')).not.toBeInTheDocument();
    expect(document.querySelector('[data-slot="skeleton"]')).toBeNull();

    const retry = within(alert).getByRole('button', { name: 'Try again' });
    await userEvent.click(retry);
    expect(failed.onRetry).toHaveBeenCalledTimes(1);

    await rerender(props(view({ timeline, timelineFailure: failure(true), stats: undefined })));
    expect(screen.getByRole('alert')).toBe(alert);
    expect(retry).toHaveAttribute('aria-disabled', 'true');

    await rerender(props(view()));
    expect(leaves(alert)).toBe(true);
    expect(screen.getByRole('heading', { name: 'Activity' })).toBeInTheDocument();
  });

  it('puts the failure of the period in the place of its figures and its chart, under the timeline', () => {
    render(RunnerActivity, props(view({ stats: undefined, periodFailure: failure() })));

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getAllByRole('slider')).toHaveLength(2);
    expect(screen.getByRole('group', { name: 'Period' })).toBeInTheDocument();
    expect(screen.queryByText('Success rate')).not.toBeInTheDocument();
    expect(screen.queryByText('Jobs per day')).not.toBeInTheDocument();
    expect(document.querySelector('[data-slot="skeleton"]')).toBeNull();
  });

  it('does not say that a period has no job while its figures load', () => {
    render(RunnerActivity, props(view({ stats: undefined })));

    expect(screen.getByText('Jobs per day')).toBeInTheDocument();
    expect(screen.queryByText(/no job/i)).not.toBeInTheDocument();
  });
});
