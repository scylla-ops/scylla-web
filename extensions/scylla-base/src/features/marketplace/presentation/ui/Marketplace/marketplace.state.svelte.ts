import { createQuery, isRetrying } from '@scylla/core-sdk';
import { toRune } from '@scylla/ui/stores';
import { contextStore } from '@platform/context';
import {
  isLoadFailed,
  titledLoadFailureOf,
} from '@shared/presentation/presenters/load-failure.presenter.ts';
import { fragmentQueries, type MarketplaceCategory } from '@base/features/pipeline';
import type { PackageStack } from '@base/features/marketplace/domain/entities/market-package.entity.ts';
import { marketplaceMessages } from '@base/features/marketplace/presentation/messages/marketplace.messages.ts';
import { marketplaceQueries } from '@base/features/marketplace/presentation/marketplace.queries.ts';
import {
  facetCounts,
  filterPackages,
  isFiltered,
  NO_FILTER,
  toggled,
  type PackageFilter,
  type PackageOrder,
} from '@base/features/marketplace/presentation/presenters/package-filter.presenter.ts';
import {
  libraryStatus,
  type LibraryStatus,
} from '@base/features/marketplace/presentation/presenters/library-status.presenter.ts';

const context = toRune(contextStore);

/** The id of the search field: "Clear filters" gives it the focus. */
export const MARKETPLACE_SEARCH_ID = 'marketplace-search';

/** The three views of the page: every package, those of the library, those of the workspace. */
export type MarketplaceTab = 'explore' | 'added' | 'published';

/**
 * The marketplace page: the packages of the marketplace, those of the workspace too, where each
 * one stands in the library, and the filters of the reader.
 */
export const createMarketplace = () => {
  const workspace = $derived(context().workspace);
  const packagesQuery = createQuery(() => marketplaceQueries.list());
  const fragmentsQuery = createQuery(() => fragmentQueries.list(workspace.id));

  const fragments = $derived(fragmentsQuery.data ?? []);
  const packages = $derived(packagesQuery.data ?? []);
  const statuses = $derived(
    Object.fromEntries(packages.map(pkg => [pkg.id, libraryStatus(pkg, fragments)])),
  );

  const kindOf = (id: string) => statuses[id]?.kind ?? 'none';
  const added = $derived(packages.filter(pkg => ['linked', 'forked'].includes(kindOf(pkg.id))));
  const published = $derived(packages.filter(pkg => kindOf(pkg.id) === 'own'));

  let tab = $state<MarketplaceTab>('explore');
  let filter = $state<PackageFilter>({ ...NO_FILTER });

  const inTab = $derived(tab === 'added' ? added : tab === 'published' ? published : packages);
  // The error of the page stays on screen while its new try runs.
  const loadFailed = $derived(isLoadFailed(packagesQuery));
  const libraryFailure = $derived(
    titledLoadFailureOf(fragmentsQuery, marketplaceMessages.libraryLoadError),
  );

  return {
    /** The first load of the two. The page stays while the library is read again after a failure. */
    get isLoading() {
      return !loadFailed && (!packagesQuery.data || (!fragmentsQuery.data && !libraryFailure));
    },
    get isError() {
      return loadFailed;
    },
    get isRetrying() {
      return isRetrying(packagesQuery);
    },
    retry() {
      void packagesQuery.refetch();
    },
    get workspaceName() {
      return workspace.name ?? '';
    },
    get tab() {
      return tab;
    },
    set tab(next: MarketplaceTab) {
      tab = next;
    },
    /** `null` with no library: it is not known which packages are in it. */
    get counts() {
      return fragmentsQuery.data ? { added: added.length, published: published.length } : null;
    },
    /** What the tab shows in the place of its packages: they come from a library that did not load. */
    get tabFailure() {
      return tab === 'explore' ? undefined : libraryFailure;
    },
    get filter() {
      return filter;
    },
    /** The tab has packages before the filters: with none shown, the filters hide them all. */
    get tabHasPackages() {
      return inTab.length > 0;
    },
    get isFiltered() {
      return isFiltered(filter);
    },
    get facets() {
      return facetCounts(inTab, filter);
    },
    get shown() {
      return filterPackages(inTab, filter);
    },
    statusOf(id: string): LibraryStatus {
      return statuses[id] ?? { kind: 'none' };
    },

    set query(next: string) {
      filter.query = next;
    },
    set order(next: PackageOrder) {
      filter.order = next;
    },
    set verifiedOnly(next: boolean) {
      filter.verifiedOnly = next;
    },
    set officialOnly(next: boolean) {
      filter.officialOnly = next;
    },
    toggleCategory(category: MarketplaceCategory) {
      filter.categories = toggled(filter.categories, category);
    },
    toggleStack(stack: PackageStack) {
      filter.stacks = toggled(filter.stacks, stack);
    },
    /** The order stays: it is not a filter. */
    clear() {
      filter = { ...NO_FILTER, order: filter.order };
    },
  };
};

export type Marketplace = ReturnType<typeof createMarketplace>;
