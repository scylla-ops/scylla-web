import { appStateOf, type AppEntity } from '../entities/app.entity.ts';
import { endedJobs, type RunnerStats } from './runner-stats.struct.ts';

/** The state of a runner in the list. `running`: online with a job now. */
export type RunnerStatus = 'running' | 'online' | 'offline' | 'never' | 'disabled';

/** The filters of the list. A running runner is also online. */
export type RunnerFilter = 'all' | 'online' | 'offline' | 'never' | 'disabled';

export const RUNNER_FILTERS: readonly RunnerFilter[] = [
  'all',
  'online',
  'offline',
  'never',
  'disabled',
];

type ListedRunner = Pick<
  AppEntity,
  'runner' | 'connected' | 'lastSeenAt' | 'runningJobs' | 'disabledAt'
>;

export const runnerStatusOf = (runner: ListedRunner): RunnerStatus => {
  if (runner.disabledAt) return 'disabled';
  const state = appStateOf(runner);
  if (state === 'online' && runner.runningJobs > 0) return 'running';
  return state;
};

const filterOfStatus = (status: RunnerStatus): Exclude<RunnerFilter, 'all'> =>
  status === 'running' ? 'online' : status;

export const matchesFilter = (runner: ListedRunner, filter: RunnerFilter): boolean =>
  filter === 'all' || filterOfStatus(runnerStatusOf(runner)) === filter;

export const countByFilter = (runners: readonly ListedRunner[]): Record<RunnerFilter, number> => {
  const counts: Record<RunnerFilter, number> = {
    all: runners.length,
    online: 0,
    offline: 0,
    never: 0,
    disabled: 0,
  };
  for (const runner of runners) counts[filterOfStatus(runnerStatusOf(runner))] += 1;
  return counts;
};

/** The name or the host name holds the text, in any case. */
export const matchesSearch = (runner: Pick<AppEntity, 'name' | 'host'>, text: string): boolean => {
  const needle = text.trim().toLowerCase();
  if (!needle) return true;
  return [runner.name, runner.host?.hostname ?? ''].some(value =>
    value.toLowerCase().includes(needle),
  );
};

export interface RunnerSummary {
  total: number;
  online: number;
  /** The jobs that the runners hold now. */
  runningJobs: number;
  offline: number;
  never: number;
}

/** The disabled runners count in the total only. */
export const summarizeRunners = (runners: readonly ListedRunner[]): RunnerSummary => {
  const counts = countByFilter(runners);
  return {
    total: counts.all,
    online: counts.online,
    runningJobs: runners
      .filter(runner => !runner.disabledAt)
      .reduce((sum, runner) => sum + runner.runningJobs, 0),
    offline: counts.offline,
    never: counts.never,
  };
};

/** The ended jobs of each of the 30 days, oldest first. */
export const dailyJobs = (stats: Pick<RunnerStats, 'days'>): number[] =>
  stats.days.map(day => endedJobs(day.outcomes));

/** The machines joined, and each key is revoked now: no machine can sign in. */
export const hasNoActiveKey = (keys: readonly { revokedAt: string }[]): boolean =>
  keys.length > 0 && keys.every(key => !!key.revokedAt);
