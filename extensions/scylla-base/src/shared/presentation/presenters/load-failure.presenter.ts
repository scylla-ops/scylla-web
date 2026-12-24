import type { MessageDescriptor } from '@lingui/core';
import { isOffline, isRetrying, type RetryingQuery } from '@scylla/core-sdk';
import { t } from '@scylla/ui/i18n';
import { loadFailureMessages } from '../messages/load-failure.messages.ts';
import { ScyllaError, type ScyllaErrorCode } from '@shared/utils/scylla-error.ts';

type LoadedQuery = RetryingQuery & { data: unknown };
type FailedQuery = LoadedQuery & { error: unknown; refetch: () => unknown };

/** The props of `ErrorState` in the place of what did not load. */
export interface LoadFailure {
  title?: string;
  /** None while the new try runs: `ErrorState` keeps the text that it had. */
  message?: string;
  retrying: boolean;
  /** With no network, the tile is neutral: nothing failed. */
  offline?: boolean;
  /** None with no network: the read starts by itself when the network comes back. */
  onRetry?: () => void;
}

/** What the page of one item says when the server answers that the item is not there. */
export interface Absence {
  message: MessageDescriptor;
  codes: readonly ScyllaErrorCode[];
}

/**
 * True when a query has no data and its last try failed, also while its new try runs, and when it
 * waits for the network. False while the first load runs, and when there is data: a refresh that fails keeps the list on the screen.
 */
export const isLoadFailed = (query: LoadedQuery): boolean => {
  // Each flag is read each time: a query result tracks only the fields that something reads.
  const { data, isError } = query;
  const retrying = isRetrying(query);
  const offline = isOffline(query);
  return data === undefined && (isError || retrying || offline);
};

/**
 * The text of an error for an `ErrorState` that does not use `loadFailureOf`: the one of the app,
 * never the raw text ("Failed to fetch"). None with no error: while the new try runs, `ErrorState`
 * keeps the text that it had.
 */
export const errorTextOf = (error: unknown): string | undefined =>
  error ? ScyllaError.from(error).userMessage() : undefined;

const messageOf = (
  error: unknown,
  fallback?: MessageDescriptor,
  absent?: Absence,
): string | undefined => {
  if (!(error instanceof ScyllaError)) return fallback ? t(fallback) : errorTextOf(error);
  return absent?.codes.includes(error.code) ? t(absent.message) : error.userMessage();
};

/**
 * The failure of `isLoadFailed`, with the reason of the server, or else `fallback`. With no network,
 * it says so and has no retry. For one of the codes of `absent`, its message. The retry stays for
 * each code: while it runs, the query has no error, so an alert with no retry for these codes
 * would change.
 */
export const loadFailureOf = (
  query: FailedQuery,
  fallback?: MessageDescriptor,
  absent?: Absence,
): LoadFailure | undefined => {
  if (!isLoadFailed(query)) return undefined;
  if (isOffline(query)) {
    return {
      title: t(loadFailureMessages.offline),
      message: t(loadFailureMessages.offlineHint),
      offline: true,
      retrying: false,
    };
  }
  return {
    message: messageOf(query.error, fallback, absent),
    retrying: isRetrying(query),
    onRetry: () => void query.refetch(),
  };
};

/**
 * The failure of `loadFailureOf` with a title that says what did not load, and the reason under it.
 * For a list in a dialog, a table or a tab, where nothing around it tells what the error is about,
 * and for a page that names what did not load.
 */
export const titledLoadFailureOf = (
  query: FailedQuery,
  title: MessageDescriptor,
): LoadFailure | undefined => {
  const failure = loadFailureOf(query);
  return failure && { ...failure, title: failure.title ?? t(title) };
};

/**
 * One failure for several reads that a page shows as one: the text of the first one, and one
 * "Try again" for each read that failed.
 */
export const oneFailureOf = (
  failures: readonly (LoadFailure | undefined)[],
): LoadFailure | undefined => {
  const all = failures.filter(failure => failure !== undefined);
  const [first] = all;
  // With no network, no retry: each of them reads again by itself.
  if (!first?.onRetry) return first;
  return {
    ...first,
    retrying: all.some(failure => failure.retrying),
    onRetry: () => all.forEach(failure => failure.onRetry?.()),
  };
};

/**
 * The same query, where the rows of the last search (`placeholderData`) are not its data. For a list
 * that shows its error in the place of these rows, also while the new try runs.
 */
export const withoutPlaceholder = (
  query: FailedQuery & { isPlaceholderData: boolean },
): FailedQuery => ({
  data: query.isPlaceholderData ? undefined : query.data,
  error: query.error,
  isError: query.isError,
  isPending: query.isPending || query.isPlaceholderData,
  isFetchedAfterMount: query.isFetchedAfterMount,
  fetchStatus: query.fetchStatus,
  refetch: () => query.refetch(),
});
