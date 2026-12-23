import type { MessageDescriptor } from '@lingui/core';
import { isRetrying, type RetryingQuery } from '@scylla/core-sdk';
import { t } from '@scylla/ui/i18n';
import { ScyllaError, type ScyllaErrorCode } from '@shared/utils/scylla-error.ts';

type LoadedQuery = RetryingQuery & { data: unknown };

/** The props of `ErrorState` in the place of what did not load. */
export interface LoadFailure {
  title?: string;
  message: string;
  retrying: boolean;
  onRetry: () => void;
}

/** What the page of one item says when the server answers that the item is not there. */
export interface Absence {
  message: MessageDescriptor;
  codes: readonly ScyllaErrorCode[];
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

/**
 * The text of an error for an `ErrorState` that does not use `loadFailureOf`: the one of the app,
 * never the raw text ("Failed to fetch"). None with no error: while the new try runs, `ErrorState`
 * keeps the text that it had.
 */
export const errorTextOf = (error: unknown): string | undefined =>
  error ? ScyllaError.from(error).userMessage() : undefined;

const messageOf = (error: unknown, fallback: MessageDescriptor, absent?: Absence): string => {
  if (!(error instanceof ScyllaError)) return t(fallback);
  return absent?.codes.includes(error.code) ? t(absent.message) : error.userMessage();
};

/**
 * The failure of `isLoadFailed`, with the reason of the server, or else `fallback`. For one of the
 * codes of `absent`, its message. The retry stays for each code: while it runs, the query has no
 * error, so an alert with no retry for these codes would change.
 */
export const loadFailureOf = (
  query: LoadedQuery & { error: unknown; refetch: () => unknown },
  fallback: MessageDescriptor,
  absent?: Absence,
): LoadFailure | undefined => {
  if (!isLoadFailed(query)) return undefined;
  return {
    message: messageOf(query.error, fallback, absent),
    retrying: isRetrying(query),
    onRetry: () => void query.refetch(),
  };
};

/**
 * The failure of `loadFailureOf` with a title that says what did not load, and the reason under it.
 * For a list in a dialog, a table or a tab: nothing around it tells what the error is about.
 */
export const titledLoadFailureOf = (
  query: LoadedQuery & { error: unknown; refetch: () => unknown },
  title: MessageDescriptor,
): LoadFailure | undefined => {
  const failure = loadFailureOf(query, title);
  return (
    failure && { ...failure, title: t(title), message: errorTextOf(query.error) ?? failure.message }
  );
};
