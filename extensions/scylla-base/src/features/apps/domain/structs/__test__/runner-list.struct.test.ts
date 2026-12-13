// @vitest-environment node
import { describe, it, expect } from 'vitest';
import {
  runnerStatusOf,
  countByFilter,
  dailyJobs,
  hasNoActiveKey,
  matchesFilter,
  matchesSearch,
  summarizeRunners,
} from '../runner-list.struct.ts';

const runner = (patch: Partial<Parameters<typeof runnerStatusOf>[0]> = {}) => ({
  runner: true,
  connected: true,
  lastSeenAt: '2026-01-01T00:00:00.000Z',
  runningJobs: 0,
  disabledAt: '',
  ...patch,
});

const running = runner({ runningJobs: 2 });
const online = runner();
const offline = runner({ connected: false });
const never = runner({ connected: false, lastSeenAt: '' });
const disabled = runner({
  connected: false,
  runningJobs: 1,
  disabledAt: '2026-10-02T00:00:00.000Z',
});
const all = [running, online, offline, never, disabled];

describe('runner list', () => {
  it('gives the state of each runner', () => {
    expect(all.map(runnerStatusOf)).toEqual(['running', 'online', 'offline', 'never', 'disabled']);
  });

  it('counts a running runner as online', () => {
    expect(countByFilter(all)).toEqual({ all: 5, online: 2, offline: 1, never: 1, disabled: 1 });
    expect(all.filter(item => matchesFilter(item, 'online'))).toEqual([running, online]);
    expect(all.filter(item => matchesFilter(item, 'all'))).toHaveLength(5);
  });

  it('sums the running jobs of the enabled runners only', () => {
    expect(summarizeRunners(all)).toEqual({
      total: 5,
      online: 2,
      runningJobs: 2,
      offline: 1,
      never: 1,
    });
  });

  it('finds a runner by its name or its host name, in any case', () => {
    const item = { name: 'build-linux-01', host: { hostname: 'DESKTOP-7Q2M1' } as never };
    expect(matchesSearch(item, 'LINUX')).toBe(true);
    expect(matchesSearch(item, 'desktop')).toBe(true);
    expect(matchesSearch(item, 'mac')).toBe(false);
    expect(matchesSearch({ name: 'gpu', host: null }, '  ')).toBe(true);
  });

  it('gives the ended jobs of each day', () => {
    const day = (completed: number, failed: number) => ({
      day: '',
      outcomes: { completed, failed, cancelled: 0, orphaned: 0 },
    });
    expect(dailyJobs({ days: [day(1, 2), day(0, 0)] })).toEqual([3, 0]);
  });

  it('finds a runner whose keys are all revoked', () => {
    expect(hasNoActiveKey([{ revokedAt: '2026-11-04' }])).toBe(true);
    expect(hasNoActiveKey([{ revokedAt: '2026-11-04' }, { revokedAt: '' }])).toBe(false);
    expect(hasNoActiveKey([])).toBe(false);
  });
});
