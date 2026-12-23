import { createQuery, isRetrying } from '@scylla/core-sdk';
import { appQueries } from '@base/features/apps/presentation/apps.queries.ts';
import {
  JOB_FILTER_STATUSES,
  type JobFilterKey,
} from '@base/features/apps/presentation/presenters/runner-jobs.presenter.ts';

/** The jobs of one step of the list: "Show 10 more" adds as many. */
export const JOBS_STEP = 10;

/** A search waits for the end of the typing. */
export const SEARCH_DELAY_MS = 300;

interface Props {
  workspaceId: string;
  appId: string;
  /** `list_jobs_by_workspace`. */
  enabled: boolean;
}

/**
 * The jobs of the Jobs tab: a filter of the states, a search, and a list that grows by 10. A new
 * filter or search starts the list again at 10 jobs.
 */
export const createRunnerJobs = (props: () => Props) => {
  let filter = $state<JobFilterKey>('all');
  let text = $state('');
  let search = $state('');
  let limit = $state(JOBS_STEP);
  let timer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => () => clearTimeout(timer));

  const list = createQuery(() =>
    appQueries.jobPage(
      props().workspaceId,
      props().appId,
      { limit, statuses: JOB_FILTER_STATUSES[filter], text: search },
      props().enabled,
    ),
  );

  // The list before "Show 10 more", from the cache: it stays on the screen when the longer one fails.
  const shorter = createQuery(() => ({
    ...appQueries.jobPage(
      props().workspaceId,
      props().appId,
      { limit: limit - JOBS_STEP, statuses: JOB_FILTER_STATUSES[filter], text: search },
      false,
    ),
    placeholderData: undefined,
  }));

  // A new try of a list that failed shows the last list as a placeholder: it is a retry too.
  const retrying = $derived(
    isRetrying({
      fetchStatus: list.fetchStatus,
      isError: list.isError && !list.data,
      isPending: list.isPending || list.isPlaceholderData,
      isFetchedAfterMount: list.isFetchedAfterMount,
    }),
  );
  const listFailed = $derived(retrying || (list.isError && !list.data));

  return {
    get filter() {
      return filter;
    },
    setFilter(next: JobFilterKey) {
      filter = next;
      limit = JOBS_STEP;
    },
    /** What the user typed. The list follows it after `SEARCH_DELAY_MS`. */
    get text() {
      return text;
    },
    setText(next: string) {
      text = next;
      clearTimeout(timer);
      timer = setTimeout(() => {
        search = next.trim();
        limit = JOBS_STEP;
      }, SEARCH_DELAY_MS);
    },
    get filtered() {
      return filter !== 'all' || !!search;
    },
    clear() {
      clearTimeout(timer);
      filter = 'all';
      text = '';
      search = '';
      limit = JOBS_STEP;
    },
    /** `undefined` while the first list loads. */
    get jobs() {
      return (list.data ?? shorter.data)?.jobs;
    },
    /** The list did not load, and its new try has not ended. A refresh that fails keeps the list. */
    get failed() {
      return listFailed && !shorter.data;
    },
    /** "Show 10 more" failed, and its new try has not ended: the shorter list stays. */
    get moreFailed() {
      return listFailed && !!shorter.data;
    },
    get error() {
      return list.error;
    },
    get retrying() {
      return retrying;
    },
    retry() {
      void list.refetch();
    },
    get more() {
      return list.data?.more ?? false;
    },
    /** A longer list or a new filter loads, and the last list stays on the screen. */
    get loading() {
      return list.isFetching && list.isPlaceholderData && !retrying;
    },
    showMore() {
      limit += JOBS_STEP;
    },
    /** The last "Show 10 more" added the job at this place of the list. */
    isAdded: (index: number) => limit > JOBS_STEP && index >= limit - JOBS_STEP,
  };
};

export type RunnerJobs = ReturnType<typeof createRunnerJobs>;
