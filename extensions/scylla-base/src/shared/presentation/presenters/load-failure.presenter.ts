import type { MessageDescriptor } from '@lingui/core';
import { isRetrying, type RetryingQuery } from '@scylla/core-sdk';
import { t } from '@scylla/ui/i18n';
import { ScyllaError } from '@shared/utils/scylla-error.ts';

type LoadedQuery = RetryingQuery & { data: unknown };

/** The props of `ErrorState` in the place of what did not load. */
export interface LoadFailure {
  title?: string;
  message: string;
  retrying: boolean;
  onRetry: () => void;
}

/**
 * True when a query has no data and its last try failed, also while its new try runs. False while
 * the first load runs, and when there is data: a refresh that fails keeps the list on the screen.
 */
export const isLoadFailed = (query: LoadedQuery): boolean => {
  // Each flag is read each time: a query result tracks only the fields that something reads.
  const { data, isError } = query;
  const retrying = isRetrying(query);
  return data === undefined && (isError || retrying);
};

/** The failure of `isLoadFailed`, with the reason of the server, or else `fallback`. */
export const loadFailureOf = (
  query: LoadedQuery & { error: unknown; refetch: () => unknown },
  fallback: MessageDescriptor,
): LoadFailure | undefined => {
  if (!isLoadFailed(query)) return undefined;
  return {
    message: query.error instanceof ScyllaError ? query.error.userMessage() : t(fallback),
    retrying: isRetrying(query),
    onRetry: () => void query.refetch(),
  };
};
