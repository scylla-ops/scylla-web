import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { getQueryClient } from '@scylla/core-sdk';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import type { FragmentEntity } from '@base/features/pipeline';
import type { MarketPackage } from '@base/features/marketplace/domain/entities/market-package.entity.ts';
import {
  libraryFragment,
  marketPackage,
} from '@base/features/marketplace/presentation/presenters/__test__/package-test-data.ts';
import MarketplacePage from './Marketplace.page.svelte';

const PACKAGES = [
  marketPackage(),
  marketPackage({
    id: 'kube-tools.helm-deploy',
    name: 'helm-deploy',
    publisher: { handle: 'kube-tools', verified: false, official: false },
    category: 'deploy',
    stacks: ['docker'],
  }),
];

const LINKED = libraryFragment({
  source: {
    kind: 'linked',
    package: { packageId: 'pnpm.node-ci', publisher: 'pnpm', name: 'node-ci', verified: true },
    addedAt: '',
    upstream: [],
    skipped: [],
  },
});

let teardown: Array<() => void> = [];

/** `packages`: the list, or the read of the list when the test drives its answers. */
const renderPage = (
  packages: MarketPackage[] | (() => Promise<MarketPackage[]>),
  fragments: FragmentEntity[] | (() => Promise<FragmentEntity[]>) = [],
) => {
  const cache = withQueryClient();
  const list = typeof packages === 'function' ? packages : () => Promise.resolve(packages);
  const library = typeof fragments === 'function' ? fragments : () => Promise.resolve(fragments);
  teardown = [
    cache.restore,
    withRegistry({
      marketplace: { marketplaceRepository: { list } },
      pipeline: { fragmentRepository: { list: library } },
    }),
  ];
  return render(MarketplacePage);
};

const grant = (permissions: Permission[]) =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        {
          scope: PermissionScope.WORKSPACE,
          scopeId: 'ws-1',
          access: { kind: 'restricted', permissions },
        },
      ],
    },
  });

/** The empty state of the results, found by its title. */
const emptyState = async (title: string) => {
  const heading = await screen.findByRole('heading', { name: title });
  return within(heading.closest<HTMLElement>('[data-slot="empty-state"]')!);
};

const cardNames = () => screen.queryAllByRole('link').map(link => link.textContent?.trim());

beforeEach(() => contextStore.setState({ workspace: { id: 'ws-1', name: 'Acme', slug: 'acme' } }));

afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

describe('MarketplacePage', () => {
  it('keeps the header while the packages load, then shapes the tabs, the filters and the cards', () => {
    renderPage(() => new Promise(() => {}));

    expect(screen.getByRole('heading', { level: 1, name: 'Marketplace' })).toBeInTheDocument();
    const search = screen.getByRole('searchbox', { name: /Search fragments/ });
    // "/" from the page reaches the search, also while the list loads.
    expect(search).toHaveAttribute('aria-keyshortcuts', '/');
    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    const grid = skeleton.querySelector('[data-part="marketplace-skeleton-grid"]');
    expect(grid?.querySelectorAll('[data-part="marketplace-skeleton-card"]')).toHaveLength(6);
  });

  it('keeps the load error on screen while "Try again" runs, then shows the packages', async () => {
    let answer!: (value: MarketPackage[]) => void;
    const list = vi
      .fn<() => Promise<MarketPackage[]>>()
      .mockRejectedValueOnce(new Error('down'))
      .mockReturnValueOnce(new Promise(resolve => (answer = resolve)));
    renderPage(list);
    const alert = await screen.findByRole('alert');
    // The header stays, with its action; there is nothing to search.
    expect(screen.getByRole('heading', { level: 1, name: 'Marketplace' })).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('alert')).toBe(alert);
    expect(within(alert).getByRole('button', { name: 'Try again' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    answer(PACKAGES);
    expect(await screen.findByRole('link', { name: /helm-deploy/ })).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('keeps the packages when a refresh fails', async () => {
    const list = vi
      .fn<() => Promise<MarketPackage[]>>()
      .mockResolvedValueOnce(PACKAGES)
      .mockRejectedValue(new Error('down'));
    renderPage(list);
    await screen.findByRole('link', { name: 'helm-deploy' });

    await getQueryClient().refetchQueries();

    expect(list).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'helm-deploy' })).toBeInTheDocument();
  });

  it('lists the packages, the most recent first, and tells those in the library', async () => {
    renderPage(PACKAGES, [LINKED]);

    expect(await screen.findByRole('link', { name: 'helm-deploy' })).toBeInTheDocument();
    expect(cardNames()).toEqual(['node-ci', 'helm-deploy']);
    expect(screen.getByText('In library · v8')).toBeInTheDocument();
  });

  describe('with a library that did not load', () => {
    const failing = () =>
      vi.fn<() => Promise<FragmentEntity[]>>().mockRejectedValue(new Error('raw text'));

    it('keeps the packages, and says nothing about the library', async () => {
      renderPage(PACKAGES, failing());

      expect(await screen.findByRole('link', { name: 'helm-deploy' })).toBeInTheDocument();
      expect(cardNames()).toEqual(['node-ci', 'helm-deploy']);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      // No count: 0 would say that no package is in the library.
      expect(screen.getByRole('tab', { name: 'Added to Acme' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Published by Acme' })).toBeInTheDocument();
    });

    it.each(['Added to Acme', 'Published by Acme'])(
      'shows the failure in the tab "%s", the same one while it tries again, then the packages',
      async name => {
        const list = failing();
        renderPage(PACKAGES, list);
        await screen.findByRole('link', { name: 'helm-deploy' });

        await userEvent.click(screen.getByRole('tab', { name }));

        const alert = screen.getByRole('alert');
        expect(alert).toHaveAttribute('data-size', 'compact');
        expect(alert).toHaveTextContent("We couldn't load the library");
        expect(screen.queryByText(/has not (added|published) a fragment yet/)).toBeNull();
        expect(screen.queryByRole('heading', { name: /^0 / })).toBeNull();

        let arrive!: (value: FragmentEntity[]) => void;
        list.mockReturnValue(new Promise(resolve => (arrive = resolve)));
        await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
        expect(screen.getByRole('alert')).toBe(alert);
        expect(screen.getByRole('tab', { name })).toBeInTheDocument();

        arrive([LINKED]);
        expect(await screen.findByRole('tab', { name: 'Added to Acme · 1' })).toBeInTheDocument();
        expect(screen.queryByRole('alert')).toBeNull();
      },
    );
  });

  it('narrows the packages with the sidebar, then clears the filters', async () => {
    renderPage(PACKAGES);
    await screen.findByRole('link', { name: 'helm-deploy' });

    await userEvent.click(screen.getByRole('checkbox', { name: /Deploy/ }));
    expect(cardNames()).toEqual(['helm-deploy']);
    expect(screen.getByRole('heading', { name: '1 Fragment' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(cardNames()).toEqual(['node-ci', 'helm-deploy']);
  });

  it('tells that no fragment is published, and leads to the library a person who saves fragments', async () => {
    grant([Permission.LIST_PIPELINES_BY_WORKSPACE, Permission.UPDATE_PIPELINE]);
    renderPage([]);

    const state = await emptyState('No fragment published yet');
    expect(state.getByText('Fragments that workspaces publish show up here.')).toBeInTheDocument();
    expect(state.getByRole('button', { name: 'Publish a fragment' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'No fragment matches' })).not.toBeInTheDocument();
  });

  it('shows no "Publish a fragment" to a reader, who has none to make public', async () => {
    grant([Permission.LIST_PIPELINES_BY_WORKSPACE]);
    renderPage(PACKAGES);
    await screen.findByRole('link', { name: 'helm-deploy' });

    expect(screen.queryByRole('button', { name: 'Publish a fragment' })).not.toBeInTheDocument();
  });

  it('shows no dead button in an empty tab without the permission of the library', async () => {
    grant([]);
    renderPage([]);

    expect((await emptyState('No fragment published yet')).queryByRole('button')).toBeNull();
    await userEvent.click(screen.getByRole('tab', { name: 'Published by Acme · 0' }));
    expect(
      (await emptyState('Acme has not published a fragment yet')).queryByRole('button'),
    ).toBeNull();
  });

  it('leads from the empty tab of the added fragments to the explore tab', async () => {
    renderPage(PACKAGES);
    await screen.findByRole('link', { name: 'helm-deploy' });

    await userEvent.click(screen.getByRole('tab', { name: 'Added to Acme · 0' }));
    const state = await emptyState('Acme has not added a fragment yet');
    await userEvent.click(state.getByRole('button', { name: 'Explore the marketplace' }));

    expect(screen.getByRole('tab', { name: 'Explore' })).toHaveAttribute('aria-selected', 'true');
    expect(cardNames()).toEqual(['node-ci', 'helm-deploy']);
  });

  it('tells that the filters hide the packages, then clears them and focuses the search', async () => {
    renderPage(PACKAGES);
    await screen.findByRole('link', { name: 'helm-deploy' });

    await userEvent.type(screen.getByRole('searchbox', { name: /Search fragments/ }), 'nothing');
    const state = await emptyState('No fragment matches');
    expect(state.getByText('Try other filters or another search.')).toBeInTheDocument();
    await userEvent.click(state.getByRole('button', { name: 'Clear filters' }));

    expect(cardNames()).toEqual(['node-ci', 'helm-deploy']);
    const search = screen.getByRole('searchbox', { name: /Search fragments/ });
    expect(search).toHaveValue('');
    expect(search).toHaveFocus();
  });

  it('keeps the packages of the library in their tab', async () => {
    renderPage(PACKAGES, [LINKED]);
    await screen.findByRole('link', { name: 'helm-deploy' });

    await userEvent.click(screen.getByRole('tab', { name: 'Added to Acme · 1' }));

    expect(cardNames()).toEqual(['node-ci']);
    const tabs = screen.getByRole('tablist');
    expect(within(tabs).getByRole('tab', { name: 'Published by Acme · 0' })).toBeInTheDocument();
  });
});
