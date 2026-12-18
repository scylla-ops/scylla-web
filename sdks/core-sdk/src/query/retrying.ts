import type { QueryObserverResult } from '@tanstack/query-core';

/** The flags of a query result that `isRetrying` reads. Each result of `createQuery` and `createQueries` has them. */
export type RetryingQuery = Pick<
  QueryObserverResult,
  'fetchStatus' | 'isError' | 'isPending' | 'isFetchedAfterMount'
>;

/**
 * True while a query fetches again (or waits for the network) after a failure that this
 * observer saw. A fetch with no data sets `status: 'pending'` and `error: null`, so without this
 * rule the error state of a page gives its place to the loading state during a retry.
 *
 * False at the first load, and false when a page mounts on a query that is in error in the
 * cache: a new visit is a new load.
 */
export const isRetrying = (query: RetryingQuery): boolean =>
  query.fetchStatus !== 'idle' && (query.isError || (query.isPending && query.isFetchedAfterMount));
