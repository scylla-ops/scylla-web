import { createMutation, createQuery } from '@scylla/core-sdk';
import { createDialogTarget } from '@scylla/ui/state';
import { toRune } from '@scylla/ui/stores';
import { Permission, can } from '@platform/authz';
import { contextStore, createSearchParams, scyllaNavigate } from '@platform/context';
import { fragmentQueries } from '@base/features/pipeline';
import {
  marketplaceMutations,
  marketplaceQueries,
} from '@base/features/marketplace/presentation/marketplace.queries.ts';
import { marketplaceMessages } from '@base/features/marketplace/presentation/messages/marketplace.messages.ts';
import {
  libraryStatus,
  type LibraryStatus,
} from '@base/features/marketplace/presentation/presenters/library-status.presenter.ts';
import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';

const context = toRune(contextStore);

/** How the add dialog opens: on the linked choice, or on the fork. */
export type AddMode = 'linked' | 'forked';

/** The tabs of the page. The first one is the default, which the URL does not name. */
const PACKAGE_TABS = ['overview', 'versions', 'readme'] as const;
export type PackageTab = (typeof PACKAGE_TABS)[number];

/**
 * The page of a package: the package, where it stands in the library, the star of the reader,
 * the add dialog, and the open tab, which is in the URL (`?tab=readme`) so that a copied link
 * opens it.
 */
export const createPackagePage = (packageId: () => string) => {
  const workspace = $derived(context().workspace);
  const fragmentsQuery = createQuery(() => fragmentQueries.list(workspace.id));
  const fragments = $derived(fragmentsQuery.data ?? []);

  const packageQuery = createQuery(() => ({
    ...marketplaceQueries.byId(packageId()),
    enabled: !!packageId(),
  }));
  const star = createMutation(() => marketplaceMutations.setStar());

  const pkg = $derived(packageQuery.data);
  const failure = $derived(
    titledLoadFailureOf(packageQuery, marketplaceMessages.packageLoadError, {
      message: marketplaceMessages.notFound,
      codes: ['NOT_FOUND'],
    }),
  );
  const libraryFailure = $derived(
    titledLoadFailureOf(fragmentsQuery, marketplaceMessages.libraryLoadError),
  );
  /** `unknown` with no library: the page does not say that the package is not in it. */
  const status = $derived<LibraryStatus | { kind: 'unknown' }>(
    pkg && fragmentsQuery.data ? libraryStatus(pkg, fragmentsQuery.data) : { kind: 'unknown' },
  );

  /** The fragment of the library that comes from this package. */
  const inLibrary = $derived('fragment' in status ? status.fragment : null);
  const mayStar = $derived(status.kind !== 'own' && status.kind !== 'unknown');

  /** A fragment in the library is in every pipeline editor: as saving one from the editor. */
  const mayAdd = $derived(can(Permission.UPDATE_PIPELINE));

  const adding = createDialogTarget<AddMode>();

  const search = createSearchParams(['tab']);
  const tab = $derived<PackageTab>(
    PACKAGE_TABS.find(known => known === search.values.tab) ?? 'overview',
  );

  return {
    /** The first load of the two. The page stays while the library is read again after a failure. */
    get isLoading() {
      return (!pkg && !failure) || (!fragmentsQuery.data && !libraryFailure);
    },
    /** Set only with no package to show. */
    get failure() {
      return failure;
    },
    /** Set only while the status is `unknown`. */
    get libraryFailure() {
      return libraryFailure;
    },
    get pkg() {
      return pkg;
    },
    get status() {
      return status;
    },
    get workspaceName() {
      return workspace.name ?? '';
    },
    get fragmentNames() {
      return fragments.map(fragment => fragment.name);
    },
    /** With an `unknown` status, the buttons are there and off: they come on in their place. */
    get showsAdd() {
      return mayAdd && (status.kind === 'none' || status.kind === 'unknown');
    },
    get canAdd() {
      return mayAdd && status.kind === 'none';
    },
    get canOpenInLibrary() {
      return inLibrary !== null;
    },
    /** A package of the workspace is starred by the others only. */
    get canStar() {
      return mayStar;
    },
    /** The call of the star runs: a second press does nothing. */
    get isStarring() {
      return star.isPending;
    },
    adding,
    get tab() {
      return tab;
    },
    selectTab(next: string) {
      search.write({ tab: next === PACKAGE_TABS[0] ? '' : next });
    },

    toggleStar() {
      if (pkg && mayStar && !star.isPending) star.mutate({ id: pkg.id, starred: !pkg.starred });
    },
    openInLibrary() {
      if (inLibrary) scyllaNavigate.goToWorkspaceRoute(`library/${inLibrary.id}`);
    },
  };
};

export type PackagePage = ReturnType<typeof createPackagePage>;
