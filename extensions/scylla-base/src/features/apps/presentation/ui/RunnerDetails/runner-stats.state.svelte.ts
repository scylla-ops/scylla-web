import { currentPathname, currentSearch, navigateTo } from '@platform/context';
import { createQuery, type RetryingQuery } from '@scylla/core-sdk';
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
import { runnerPageMessages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';
import {
  titledLoadFailureOf,
  type LoadFailure,
} from '@shared/presentation/presenters/load-failure.presenter.ts';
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
  /** The days of the timeline did not load. */
  readonly timelineFailure: LoadFailure | undefined;
  /** How much the activity shows. While the timeline loads, the level of its days. */
  readonly level: ActivityLevel;
  readonly period: StatsPeriod;
  readonly stats: RunnerStats | undefined;
  /** The figures of the period did not load. */
  readonly periodFailure: LoadFailure | undefined;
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

type StatsQuery = RetryingQuery & {
  data: RunnerStats | undefined;
  isPlaceholderData: boolean;
  error: unknown;
  refetch: () => unknown;
};

/**
 * The failure of the figures. While a new try runs, the query gives the last period as a
 * placeholder: it is not the data of this one, and the error stays.
 */
const failureOf = (query: StatsQuery): LoadFailure | undefined =>
  titledLoadFailureOf(
    {
      data: query.isPlaceholderData ? undefined : query.data,
      error: query.error,
      isError: query.isError,
      isPending: query.isPending || query.isPlaceholderData,
      isFetchedAfterMount: query.isFetchedAfterMount,
      fetchStatus: query.fetchStatus,
      refetch: query.refetch,
    },
    runnerPageMessages.statsLoadError,
  );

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
    canHaveTimeline && (!timelineQuery.data || endedJobs(timelineQuery.data.outcomes) > 0),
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
    get timelineFailure() {
      return failureOf(timelineQuery);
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
    get periodFailure() {
      return failureOf(periodQuery);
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
