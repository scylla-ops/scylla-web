import { currentPathname, currentSearch, navigateTo } from '@platform/context';
import { createQuery } from '@scylla/core-sdk';
import { appStateOf, type AppEntity } from '@base/features/apps/domain/entities/app.entity.ts';
import {
  endedJobs,
  type RunnerStats,
} from '@base/features/apps/domain/structs/runner-stats.struct.ts';
import {
  clampPeriod,
  dayOf,
  periodBounds,
  presetPeriod,
  recentPeriod,
  type Day,
  type PeriodPreset,
  type StatsPeriod,
} from '@base/features/apps/domain/structs/stats-period.struct.ts';
import {
  parsePeriodSearch,
  writePeriodSearch,
  type PeriodChoice,
} from '@base/features/apps/presentation/mappers/period-search.mapper.ts';
import { appQueries } from '@base/features/apps/presentation/apps.queries.ts';
import {
  activityLevel,
  type ActivityLevel,
} from '@base/features/apps/presentation/presenters/runner-activity.presenter.ts';

export interface RunnerTimelineData {
  /** From the creation of the runner to today, at most a year. */
  bounds: StatsPeriod;
  /** `undefined` while it loads. */
  stats: RunnerStats | undefined;
  /** `null` for a window that the user moved. */
  preset: PeriodPreset | null;
}

export interface RunnerStatsView {
  /** `null` for a runner with no ended job: the chart then shows the last 30 days. */
  readonly timeline: RunnerTimelineData | null;
  /** How much the activity shows. While the timeline loads, the level of its days. */
  readonly level: ActivityLevel;
  readonly period: StatsPeriod;
  readonly stats: RunnerStats | undefined;
  readonly today: Day;
  readonly joined: Day;
  readonly disabled: Day | null;
  readonly never: boolean;
  choose: (choice: PeriodChoice) => void;
}

interface Props {
  appId: string;
  workspaceId: string;
  runner: AppEntity | undefined;
}

/**
 * The job stats of the runner page: the timeline since the creation of the runner, and the period
 * that the user chose on it. The period is in the URL, so a link or a reload keeps it.
 */
export const createRunnerStats = (
  props: () => Props,
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- the time of the opening of the page, never state
  now = new Date(),
): RunnerStatsView => {
  let revision = $state(0);

  const today = dayOf(now);
  const runner = $derived(props().runner);
  const joined = $derived(dayOf(runner?.createdAt || now));
  const disabled = $derived(runner?.disabledAt ? dayOf(runner.disabledAt) : null);
  const never = $derived(!!runner && appStateOf(runner) === 'never');
  const bounds = $derived(periodBounds(runner?.createdAt ?? '', now));
  const choice = $derived.by(() => {
    void revision;
    return parsePeriodSearch(currentSearch());
  });

  const canHaveTimeline = $derived(!!runner && !never);
  const timelineQuery = createQuery(() =>
    appQueries.runnerStatsOf(props().appId, props().workspaceId, canHaveTimeline ? bounds : null),
  );
  const hasTimeline = $derived(
    canHaveTimeline &&
      !timelineQuery.isError &&
      (!timelineQuery.data || endedJobs(timelineQuery.data.outcomes) > 0),
  );

  const level = $derived(activityLevel(hasTimeline, bounds));

  // With no timeline to move a window on, the chart shows each day since the runner joined.
  const period = $derived.by(() => {
    if (!hasTimeline) return recentPeriod(now);
    if (level === 'line' || level === 'chart') return bounds;
    return typeof choice === 'object' ? clampPeriod(choice, bounds) : presetPeriod(choice, bounds);
  });
  const periodQuery = createQuery(() =>
    appQueries.runnerStatsOf(props().appId, props().workspaceId, runner ? period : null),
  );

  const choose = (next: PeriodChoice) => {
    navigateTo(`${currentPathname()}${writePeriodSearch(currentSearch(), next)}`, {
      replace: true,
    });
    revision += 1;
  };

  return {
    get timeline() {
      if (!hasTimeline) return null;
      return {
        bounds,
        stats: timelineQuery.data,
        preset: typeof choice === 'string' ? choice : null,
      };
    },
    get level() {
      return level;
    },
    get period() {
      return period;
    },
    get stats() {
      return periodQuery.data;
    },
    today,
    get joined() {
      return joined;
    },
    get disabled() {
      return disabled;
    },
    get never() {
      return never;
    },
    choose,
  };
};
