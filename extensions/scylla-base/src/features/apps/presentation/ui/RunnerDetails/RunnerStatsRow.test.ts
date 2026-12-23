import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/svelte';
import { render } from '@test/render.ts';
import RunnerStatsRow from './RunnerStatsRow.svelte';

const stats = (completed: number) => ({
  runnerId: 'a-1',
  outcomes: { completed, failed: 0, cancelled: 0, orphaned: 0 },
  medianMs: null,
  p95Ms: null,
  days: [],
});
const period = { from: '2026-11-01', to: '2026-11-04' } as const;

/** The line under the number of jobs of the period. */
const caption = (props: {
  stats: ReturnType<typeof stats> | undefined;
  lastRunAt: string | null | undefined;
}) => {
  render(RunnerStatsRow, { period, today: '2026-11-04', ...props });
  return document.querySelector('dd span + span')?.textContent?.trim();
};

describe('RunnerStatsRow', () => {
  it('says "No run yet" only when the runner has no job', () => {
    expect(caption({ stats: stats(0), lastRunAt: null })).toBe('No run yet');
  });

  it.each([
    ['the jobs load, or did not load', stats(3), undefined],
    ['the stats load', undefined, null],
    ['the stats have jobs that the server deleted since', stats(3), null],
  ])('gives a dash when %s', (_, loaded, lastRunAt) => {
    expect(caption({ stats: loaded, lastRunAt })).toBe('–');
    expect(screen.queryByText('No run yet')).not.toBeInTheDocument();
  });

  it('gives the time of the last run', () => {
    const lastRunAt = new Date(Date.now() - 3_600_000).toISOString();

    expect(caption({ stats: stats(3), lastRunAt })).toMatch(/^Last .*ago$/);
  });
});
