import {
  MutationCache,
  QueryCache,
  QueryClient,
  type Query,
} from '@tanstack/query-core';
import type { QueryErrorHandler, QueryErrorOptions, QueryRetryPolicy } from '@scylla/core-sdk';

/**
 * What the `meta` of a query or a mutation says about its error. `showsOwnError` can be a function
 * of the error: a form shows some refusals under a field, and not the others.
 */
const flagsOf = (meta?: Record<string, unknown>, error?: unknown): QueryErrorOptions => ({
  ...((meta?.showsOwnError === true ||
    (typeof meta?.showsOwnError === 'function' && meta.showsOwnError(error) === true)) && {
    showsOwnError: true,
  }),
  ...(meta?.toastsLoadError === true && { toastsLoadError: true }),
});

type AnyQuery = Query<unknown, unknown, unknown>;

/** False for a place that waits for its `enabled`: it reads nothing, so it does not count. */
const isReading = (query: AnyQuery, { options }: AnyQuery['observers'][number]): boolean =>
  (typeof options.enabled === 'function' ? options.enabled(query) : options.enabled) !== false;

/**
 * The flags of a query, from each place that reads it now. The `meta` of the query is the one of
 * the last place that mounted, so it alone loses the flag of the others. The toast shows as soon as
 * one place has nothing to show the error, and stops only when each place shows it.
 */
const queryFlagsOf = (query: AnyQuery): QueryErrorOptions => {
  const places = query.observers
    .filter(observer => isReading(query, observer))
    .map(observer => flagsOf(observer.options.meta));
  // A read with no place: `fetchQuery`.
  if (places.length === 0) return flagsOf(query.meta);
  return {
    ...(places.every(place => place.showsOwnError) && { showsOwnError: true }),
    ...(places.some(place => place.toastsLoadError) && { toastsLoadError: true }),
  };
};

/**
 * The app's one query cache. Every error goes to the handlers of the
 * extensions: a query or a mutation never adds its own `onError` toast.
 *
 * A refetch on focus, on reconnect or by a poll fails again at each turn during an outage:
 * the handlers get `repeated` once the person was told, until the query has a success. They get `noData` for a first load: its
 * place on the page shows the error.
 *
 * `@tanstack/query-core` must stay at the exact version that `@tanstack/svelte-query`
 * pins: two copies would silently split the cache.
 */
export const createAppQueryClient = (
  handlers: readonly QueryErrorHandler[],
  retryPolicies: readonly QueryRetryPolicy[] = [],
): QueryClient => {
  /** The queries in error whose failure the person knows: from a toast, or from their place. */
  const told = new WeakSet<AnyQuery>();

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
        const flags = queryFlagsOf(query);
        const noData = query.state.data === undefined;
        report(error, 'query', {
          ...flags,
          ...(told.has(query) && { repeated: true }),
          ...(noData && { noData: true }),
        });
        // A first load with no flag gets no toast, and its place can be silent: it tells nobody.
        if (!noData || flags.toastsLoadError || flags.showsOwnError) told.add(query);
      },
      onSuccess: (_data, query) => {
        told.delete(query);
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) =>
        report(error, 'mutation', flagsOf(mutation.meta, error)),
    }),
    defaultOptions: { queries: { retry: shouldRetry } },
  });
};
