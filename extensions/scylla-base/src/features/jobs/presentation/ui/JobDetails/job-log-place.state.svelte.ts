import { currentPathname, currentSearch, navigateTo } from '@platform/context';
import {
  jobLogSearch,
  readJobLogPlace,
} from '@base/features/jobs/presentation/presenters/job-log-place.presenter.ts';
import { lineOfHash } from '@base/features/jobs/presentation/presenters/log-lines.presenter.ts';

export interface JobLogPlaceState {
  /** The node of the log, or `null` for the whole job. */
  readonly nodeId: string | null;
  readonly fullscreen: boolean;
  /** Whether the URL asks for a log, by its node or by a line. */
  readonly open: boolean;
  close: () => void;
  /** Shows the log of one node, or of the whole job with `null`. */
  select: (nodeId: string | null) => void;
  setFullscreen: (fullscreen: boolean) => void;
}

/**
 * The log that the job page shows, kept in the URL (`?node=build`, `?fullscreen=1`) so a link
 * opens the same view. `nodeIds` is a getter: the nodes arrive with the job. The query string is
 * read back from the router, never copied. A change of node drops the link to a line (`#L150`):
 * it is a line of the other log. The full screen keeps it.
 */
export const createJobLogPlace = (nodeIds: () => readonly string[]): JobLogPlaceState => {
  // Bumped by each write so the place re-reads `currentSearch()`.
  let revision = $state(0);

  const place = $derived.by(() => {
    void revision;
    return readJobLogPlace(currentSearch(), nodeIds());
  });

  const write = (change: { nodeId?: string | null; fullscreen?: boolean; close?: boolean }) => {
    const keepsLog = change.nodeId === undefined && !change.close;
    const hash = keepsLog ? (globalThis.location?.hash ?? '') : '';
    const search = jobLogSearch(currentSearch().split('#')[0], change);
    navigateTo(`${currentPathname()}${search}${hash}`, { replace: true });
    revision += 1;
  };

  return {
    get nodeId() {
      return place.nodeId;
    },
    get fullscreen() {
      return place.fullscreen;
    },
    get open() {
      void revision;
      return place.open || lineOfHash(globalThis.location?.hash ?? '') !== null;
    },
    select: (nodeId: string | null) => {
      if (nodeId !== place.nodeId || !place.open) write({ nodeId });
    },
    close: () => write({ close: true }),
    setFullscreen: (fullscreen: boolean) => {
      if (fullscreen !== place.fullscreen) write({ fullscreen });
    },
  };
};
