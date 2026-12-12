import { createSearchParams } from '@platform/context';

/** The tabs of the runner page, the most useful first. The first one is the default. */
export const RUNNER_TABS = ['overview', 'jobs', 'activity', 'settings', 'machine'] as const;
export type RunnerTab = (typeof RUNNER_TABS)[number];

/**
 * The open tab of the runner page. It is in the URL (`?tab=jobs`), so that a link, a reload and the
 * back button open it again. The default tab writes nothing. A tab that the user may not see gives
 * the default tab.
 */
export const createRunnerTab = (shown: () => readonly RunnerTab[]) => {
  const search = createSearchParams(['tab']);
  const current = $derived<RunnerTab>(
    shown().find(tab => tab === search.values.tab) ?? RUNNER_TABS[0],
  );

  return {
    get current() {
      return current;
    },
    select(next: string) {
      const tab = RUNNER_TABS.find(known => known === next);
      if (tab) search.write({ tab: tab === RUNNER_TABS[0] ? '' : tab });
    },
  };
};

export type RunnerTabState = ReturnType<typeof createRunnerTab>;
