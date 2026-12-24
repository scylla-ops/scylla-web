import { getQueryClient, type QueryErrorHandler } from '@scylla/core-sdk';
import { toast } from '@scylla/ui/utils';
import { closeSession, loginPathBackTo } from '@base/features/login';
import { checkService, serviceStatus } from '@platform/grpc';
import { ScyllaError } from '@shared/utils/scylla-error.ts';

/** The session is gone: after the sign-in, the user comes back to this page. */
const signOutAndReturn = (): void => {
  void closeSession();
  window.location.href = loginPathBackTo(window.location);
};

/** The reads of one page fail together: the time to know if one of them shows the failure, in ms. */
const SAME_FAILURE_MS = 400;

const UNREACHABLE_TOAST = 'unreachable';

/**
 * Whether a place of the page shows this failure: a read with no data and no wish for a toast, that
 * failed at the same time. A read that a click starts later has its own message.
 */
const shownInPlace = (error: ScyllaError, failedAt: number): boolean =>
  getQueryClient()
    .getQueryCache()
    .findAll({ type: 'active' })
    .some(
      query =>
        query.state.status === 'error' &&
        query.state.data === undefined &&
        ScyllaError.from(query.state.error).code === error.code &&
        Math.abs(query.state.errorUpdatedAt - failedAt) <= SAME_FAILURE_MS &&
        !query.observers.some(place => place.options.meta?.toastsLoadError === true),
    );

/** The toast of a read with no place for its error, unless another place shows the same failure. */
const toastUnlessShown = (error: ScyllaError, failedAt: number, toastId?: string): void => {
  setTimeout(() => {
    if (!shownInPlace(error, failedAt)) toast.error(error.userMessage(), { id: toastId });
  }, SAME_FAILURE_MS);
};

/**
 * A read that did not get to the server. In an outage, the banner of the shell (`ServiceBanner`)
 * tells the user. When the API answers, this read is blocked or its service is down, and no banner
 * shows: it gets a toast, and the reads that fail together share it (`id`).
 */
const reportUnreachable = async (error: ScyllaError, noData: boolean): Promise<void> => {
  const failedAt = Date.now();
  await checkService();
  if (serviceStatus.unavailable) return;
  if (noData) toastUnlessShown(error, failedAt, UNREACHABLE_TOAST);
  else toast.error(error.userMessage(), { id: UNREACHABLE_TOAST });
};

/**
 * The only error toast of the app: never add an `onError` toast in a query or a
 * mutation. A failure on the network never ends the session: only the server ends
 * it, with `UNAUTHENTICATED`. A mutation that the server refused because the item
 * changed since it was read is a conflict: the toast says so, and every query is
 * invalidated so that the screen shows what the server has (the client cannot
 * know which item the server refused). An error that is not a `ScyllaError` is
 * a bug: it gets the generic message. A page that shows the error itself gets no toast and no
 * sign-out on the network, but a lost session still ends here. A query that failed at its last
 * fetch too gets no new toast: during an outage, each focus and each poll fails again. A query with
 * no data gets none either: the place of the data shows the error. `meta: { toastsLoadError: true }`
 * is for a read with no such place, such as the one that a click starts. When the page shows the same
 * failure in the place of its list, the reads around it add no toast: one failure, one message.
 */
export const reportQueryError: QueryErrorHandler = (thrown, source, options) => {
  const error = ScyllaError.from(thrown);

  if (error.code === 'UNAUTHENTICATED') {
    signOutAndReturn();
    return;
  }

  error.log();

  if (options?.showsOwnError || options?.repeated) return;

  // A first load that failed: its place on the page shows the error, so a toast says it twice.
  if (source === 'query' && options?.noData && !options.toastsLoadError) return;

  if (source === 'query' && error.isNetworkError()) {
    void reportUnreachable(error, options?.noData === true);
    return;
  }

  if (source === 'query' && options?.noData) {
    toastUnlessShown(error, Date.now());
    return;
  }

  if (source === 'mutation' && error.isConflict()) {
    toast.warning(error.mutationMessage());
    void getQueryClient().invalidateQueries();
    return;
  }

  toast.error(error.userMessage());
};
