// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { AppEntity } from '@base/features/apps';
import type { JobEntity } from '@base/features/jobs';
import { t } from '@scylla/ui/i18n';
import { viewMessages } from '@base/features/dashboard/presentation/messages/widgets-view.messages.ts';
import { loadText } from '../runner-widget.presenter.ts';
import { durationText } from '../job-figures.presenter.ts';
import {
  capacityOf,
  countChange,
  countText,
  dateLine,
  outcomeShares,
  timelineTicks,
} from '../view-figures.presenter.ts';

const runner = (overrides: Partial<AppEntity>): AppEntity =>
  ({
    id: 'runner',
    name: 'runner',
    runner: true,
    connected: true,
    runningJobs: 0,
    disabledAt: '',
    capacity: 2,
    host: { capacity: 4 },
    ...overrides,
  }) as AppEntity;

const job = (overrides: Partial<JobEntity>): JobEntity =>
  ({ id: 'job', pipelineId: 'p', status: 'completed', createdAt: '', updatedAt: '', nodes: [], nodeExecutions: [], ...overrides });

describe('view figures', () => {
  it('counts the slots in use of the connected runners, and marks the slots of the others offline', () => {
    const capacity = capacityOf([
      runner({ id: 'a', runningJobs: 1 }),
      runner({ id: 'b', name: 'runner-us-1', connected: false }),
      runner({ id: 'c', disabledAt: '2026-01-01T00:00:00Z' }),
    ]);

    expect(capacity).toMatchObject({ online: 1, total: 2, busy: 1, slots: 2, offline: 'runner-us-1' });
    expect(capacity.states).toEqual(['busy', 'free', 'offline', 'offline']);
  });

  it('splits the bar of a ratio over the decided jobs only', () => {
    expect(outcomeShares({ completed: 3, failed: 1, orphaned: 0, cancelled: 5 })).toEqual({
      completed: 75,
      failed: 25,
      orphaned: 0,
    });
  });

  it('places the ended jobs of the last 24 hours, the oldest at the left', () => {
    const now = Date.parse('2026-01-02T00:00:00Z');
    const ticks = timelineTicks(
      [
        job({ id: 'late', status: 'failed', createdAt: '2026-01-01T18:00:00Z', finishedAt: 'x' }),
        job({ id: 'early', createdAt: '2026-01-01T06:00:00Z', finishedAt: 'x' }),
        job({ id: 'running', status: 'running', createdAt: '2026-01-01T23:00:00Z' }),
      ],
      now,
    );

    expect(ticks.map(tick => [tick.id, tick.left, tick.tone])).toEqual([
      ['early', 25, 'passed'],
      ['late', 75, 'failed'],
    ]);
  });

  it('gives the change of a count, or nothing with no previous period', () => {
    expect(countChange(164, 152)).toMatchObject({ label: '+12 vs previous', direction: 'up' });
    expect(countChange(3, null)).toBeNull();
  });
});

describe('the language of the UI', () => {
  it('writes a load and a duration in English', () => {
    expect(loadText(45)).toBe('45%');
    expect(loadText(null)).toBe('–');
    expect(durationText(19)).toBe('19\u00a0s');
  });

  it('counts one job of the last 24 hours in the singular', () => {
    expect(t(viewMessages.jobsAndFailed(1, 0))).toBe('1 job · 0 failed');
    expect(t(viewMessages.jobsAndFailed(3, 1))).toBe('3 jobs · 1 failed');
  });

  it('writes a large number and the day in English', () => {
    expect(countText(1312)).toBe('1,312');
    expect(dateLine(new Date('2026-11-23T10:20:00.000Z'), 'UTC')).toBe('Monday 23 November, 10:20');
  });
});
