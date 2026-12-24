import { MutationCache, QueryCache, QueryClient, type Query } from '@tanstack/query-core';
import type { QueryErrorHandler, QueryErrorOptions, QueryRetryPolicy } from '@scylla/core-sdk';

/** What the `meta` of a query or a mutation says about its error. */
const flagsOf = (meta?: Record<string, unknown>): QueryErrorOptions => ({
  ...(meta?.showsOwnError === true && { showsOwnError: true }),
  ...(meta?.toastsLoadError === true && { toastsLoadError: true }),
});

/**
 * The app's one query cache. Every error goes to the handlers of the
 * extensions: a query or a mutation never adds its own `onError` toast.
 *
 * A refetch on focus, on reconnect or by a poll fails again at each turn during an outage:
 * the handlers get `repeated` until the query has a success. They get `noData` for a first load: its
 * place on the page shows the error.
 *
 * `@tanstack/query-core` must stay at the exact version that `@tanstack/svelte-query`
 * pins: two copies would silently split the cache.
 */
export const createAppQueryClient = (
  handlers: readonly QueryErrorHandler[],
  retryPolicies: readonly QueryRetryPolicy[] = [],
): QueryClient => {
  const failing = new WeakSet<Query<unknown, unknown, unknown>>();

  const report = (
    error: unknown,
    source: 'query' | 'mutation',
    options: QueryErrorOptions,
  ) => {
    if (handlers.length === 0) console.error(`Unhandled ${source} error:`, error);
    handlers.forEach(handle => handle(error, source, options));
  };

  const shouldRetry = (failureCount: number, error: unknown): boolean => {
    if (retryPolicies.some(policy => policy(failureCount, error) === false)) return false;
    return failureCount < 3;
  };

  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        report(error, 'query', {
          ...flagsOf(query.meta),
          ...(failing.has(query) && { repeated: true }),
          ...(query.state.data === undefined && { noData: true }),
        });
        failing.add(query);
      },
      onSuccess: (_data, query) => {
        failing.delete(query);
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) =>
        report(error, 'mutation', flagsOf(mutation.meta)),
    }),
    defaultOptions: { queries: { retry: shouldRetry } },
  });
};
