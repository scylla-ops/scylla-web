import { createQuery, isRetrying } from '@scylla/core-sdk';
import { toRune } from '@scylla/ui/stores';
import { contextStore } from '@platform/context';
import { isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
import { fragmentQueries } from '@base/features/pipeline/presentation/fragment.queries.ts';
import {
  countInScope,
  filterFragments,
  libraryTags,
  sourceCounts,
  type FragmentOrder,
  type LibraryScope,
  type SourceFilter,
} from '@base/features/pipeline/presentation/presenters/fragment.presenter.ts';

const context = toRune(contextStore);

export type LibraryTab = Exclude<LibraryScope, 'all'>;

/** The id of the search field: "Clear search" gives it the focus. */
export const LIBRARY_SEARCH_ID = 'library-search';

/**
 * The library page: the fragments of the workspace, or those of the marketplace (the community
 * tab), searched, narrowed by a tag or by their source, and sorted.
 */
export const createFragmentLibrary = () => {
  const workspace = $derived(context().workspace);
  const fragmentsQuery = createQuery(() => fragmentQueries.list(workspace.id));
  // The error of the library stays on screen while its new try runs.
  const retrying = $derived(isRetrying(fragmentsQuery));

  let query = $state('');
  let tab = $state<LibraryTab>('organization');
  let tag = $state<string | null>(null);
  let source = $state<SourceFilter>('all');
  let order = $state<FragmentOrder>('most-used');

  const fragments = $derived(fragmentsQuery.data ?? []);
  const tags = $derived(libraryTags(fragments));
  const shown = $derived(filterFragments(fragments, { query, scope: tab, tag, source, order }));
  const counts = $derived({
    organization: countInScope(fragments, 'organization'),
    favorites: countInScope(fragments, 'favorites'),
    community: countInScope(fragments, 'community'),
    ...sourceCounts(fragments),
  });

  return {
    get workspaceName() {
      return workspace.name ?? '';
    },
    get isLoading() {
      return fragmentsQuery.isLoading && !retrying;
    },
    get isError() {
      return isLoadFailed(fragmentsQuery);
    },
    get isRetrying() {
      return retrying;
    },
    retry() {
      void fragmentsQuery.refetch();
    },
    /** The tab has no fragment at all, whatever the search. */
    get isEmpty() {
      return counts[tab] === 0;
    },
    get counts() {
      return counts;
    },
    get tags() {
      return tags;
    },
    get shown() {
      return shown;
    },
    /** A search, a tag or a source narrows the tab. */
    get isNarrowed() {
      return query.trim() !== '' || tag !== null || source !== 'all';
    },
    get query() {
      return query;
    },
    set query(next: string) {
      query = next;
    },
    get tab() {
      return tab;
    },
    set tab(next: LibraryTab) {
      tab = next;
      tag = null;
      source = 'all';
    },
    get tag() {
      return tag;
    },
    set tag(next: string | null) {
      tag = next;
    },
    get source() {
      return source;
    },
    set source(next: SourceFilter) {
      source = next;
    },
    get order() {
      return order;
    },
    set order(next: FragmentOrder) {
      order = next;
    },
    /** The search, the tag and the source go; the tab and the order stay. */
    clear() {
      query = '';
      tag = null;
      source = 'all';
    },
  };
};

export type FragmentLibrary = ReturnType<typeof createFragmentLibrary>;
