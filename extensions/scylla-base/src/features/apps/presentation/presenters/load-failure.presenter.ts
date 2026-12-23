import type { MessageDescriptor } from '@lingui/core';
import { isRetrying, type RetryingQuery } from '@scylla/core-sdk';
import { t } from '@scylla/ui/i18n';
import { ScyllaError } from '@shared/utils/scylla-error.ts';

/** What a card shows with `ErrorState` in the place of a list that did not load. */
export interface LoadFailure {
  title?: string;
  message: string;
  retrying: boolean;
  onRetry: () => void;
}

/**
 * The failure of a query with no data, also while its new try runs. `undefined` while the first
 * load runs, and when there is data: a refresh that fails keeps the list on the screen.
 */
export const loadFailureOf = (
  query: RetryingQuery & { data: unknown; error: unknown; refetch: () => unknown },
  fallback: MessageDescriptor,
): LoadFailure | undefined => {
  if (query.data !== undefined) return undefined;
  const retrying = isRetrying(query);
  if (!retrying && !query.isError) return undefined;
  return {
    message: query.error instanceof ScyllaError ? query.error.userMessage() : t(fallback),
    retrying,
    onRetry: () => void query.refetch(),
  };
};
