import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { expectNoLayoutShift } from '@test/layout.ts';
import { installTestNavigator } from '@test/navigator.ts';
import {
  endTransitions,
  findTooltip,
  render,
  withQueryClient,
  withRegistry,
} from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { FragmentEntity } from '@base/features/pipeline';
import {
  libraryFragment,
  marketPackage,
} from '@base/features/marketplace/presentation/presenters/__test__/package-test-data.ts';
import PackagePage from './Package.page.svelte';
import { packageCrumbName } from '@base/features/marketplace/presentation/package-crumb.state.svelte.ts';

const grant = (permissions: Permission[]) =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        { scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'restricted', permissions } },
      ],
    },
  });

const PAGE = '/acme/marketplace/pnpm.node-ci';

let teardown: Array<() => void> = [];

const renderPage = (
  fragments: FragmentEntity[] = [],
  getById = vi.fn().mockResolvedValue(marketPackage()),
  list = vi.fn().mockResolvedValue(fragments),
) => {
  const cache = withQueryClient();
  const fragmentRepository = {
    list,
    addFromMarketplace: vi.fn().mockResolvedValue(libraryFragment({ id: 'added' })),
  };
  const marketplaceRepository = {
    getById,
    setStar: vi.fn().mockResolvedValue(marketPackage({ starred: true, stars: 11 })),
  };
  teardown = [
    cache.restore,
    withRegistry({
      marketplace: { marketplaceRepository },
      pipeline: { fragmentRepository },
      user: {
        userRepository: {
          getMe: () => Promise.resolve({ id: 'rem', username: 'rem', displayName: 'Rem' }),
        },
      },
    }),
  ];
  const { unmount } = render(PackagePage, { packageId: 'pnpm.node-ci' });
  return { fragmentRepository, marketplaceRepository, unmount };
};

beforeEach(() => {
  contextStore.setState({ workspace: { id: 'ws-1', name: 'Acme', slug: 'acme' } });
  grant([Permission.UPDATE_PIPELINE]);
});

afterEach(() => teardown.forEach(restore => restore()));

describe('PackagePage', () => {
  it('shapes the loading state as the page: the tabs, the overview and its cards, under the header', () => {
    renderPage([], vi.fn().mockReturnValue(new Promise(() => {})));

    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    expect(screen.getAllByRole('status')).toHaveLength(1);
    // The tabs, the overview and three cards.
    expect(skeleton.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(5);
    expect(document.querySelector('[data-slot="page-header"]')).not.toContainElement(skeleton);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(skeleton.querySelector('[data-part="package-skeleton-overview"]')).toBeInTheDocument();
    expect(skeleton.querySelectorAll('[data-part="package-skeleton-card"]')).toHaveLength(3);
  });

  it('says that the package does not exist when the server does not find it', async () => {
    renderPage([], vi.fn().mockRejectedValue(new ScyllaError('raw text', { code: 'NOT_FOUND' })));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This package does not exist, or is no longer in the marketplace.',
    );
    // The header stays, with the kind of the page as its title and no action.
    const title = screen.getByRole('heading', { level: 1, name: 'Package' });
    expect(within(title.closest('header')!).queryByRole('button')).not.toBeInTheDocument();
  });

  it.each(['UNAVAILABLE', 'PERMISSION_DENIED'] as const)(
    'does not say that the package does not exist for %s, and tries again in place',
    async code => {
      const error = new ScyllaError('raw text', { code });
      let arrive: (value: unknown) => void = () => undefined;
      const getById = vi
        .fn()
        .mockRejectedValueOnce(error)
        .mockReturnValueOnce(new Promise(resolve => (arrive = resolve)));
      renderPage([], getById);

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(error.userMessage());
      expect(alert).not.toHaveTextContent('does not exist');
      const retry = within(alert).getByRole('button', { name: 'Try again' });
      await userEvent.click(retry);
      await vi.waitFor(() => expect(retry).toHaveAttribute('aria-disabled', 'true'));
      expect(screen.getByRole('alert')).toBe(alert);

      arrive(marketPackage());
      expect(await screen.findByRole('heading', { name: 'node-ci' })).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
  );

  it('shows an error with no retry for a package with no version', async () => {
    renderPage([], vi.fn().mockResolvedValue(marketPackage({ versions: [] })));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The marketplace could not be loaded.');
    expect(within(alert).queryByRole('button')).not.toBeInTheDocument();
  });

  describe('when the library does not load', () => {
    const linkedFragment = libraryFragment({
      source: {
        kind: 'linked',
        package: { packageId: 'pnpm.node-ci', publisher: 'pnpm', name: 'node-ci', verified: true },
        addedAt: '',
        upstream: [],
        skipped: [],
      },
    });

    const readsAgain = () => {
      let arrive: (value: unknown) => void = () => undefined;
      const list = vi
        .fn()
        .mockRejectedValueOnce(new ScyllaError('raw text', { code: 'UNAVAILABLE' }))
        .mockReturnValueOnce(new Promise(resolve => (arrive = resolve)));
      return { list, arrive: (value: unknown) => arrive(value) };
    };

    it('turns off what needs the library, and says why in the status card', async () => {
      const error = new ScyllaError('raw text', { code: 'UNAVAILABLE' });
      renderPage([], undefined, vi.fn().mockRejectedValue(error));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('The library could not be loaded.');
      expect(alert).toHaveTextContent(error.userMessage());
      expect(alert).toHaveAttribute('data-size', 'compact');
      expect(screen.getByRole('heading', { name: 'node-ci' })).toBeInTheDocument();
      expect(screen.queryByText(/Not in the Acme library/)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Open in library' })).not.toBeInTheDocument();
      const star = screen.getByRole('button', { name: 'Star · 10' });
      expect(star).toHaveAttribute('aria-disabled', 'true');
      expect(star).toHaveAccessibleDescription('The library could not be loaded.');
    });

    it('keeps Fork and Add to library in their place, where they do nothing and say why', async () => {
      renderPage(
        [],
        undefined,
        vi.fn().mockRejectedValue(new ScyllaError('', { code: 'INTERNAL' })),
      );

      // Before the clicks: a click moves the pointer, and the tooltip of the last button can stay.
      await userEvent.hover(await screen.findByRole('button', { name: 'Fork' }));
      expect(await findTooltip()).toHaveTextContent('The library could not be loaded.');

      for (const name of ['Fork', 'Add to library']) {
        const button = await screen.findByRole('button', { name });
        expect(button).toHaveAttribute('aria-disabled', 'true');
        expect(button).toHaveAccessibleDescription('The library could not be loaded.');
        await userEvent.click(button);
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      }
    });

    it('moves no button of the header when the retry finds that the package is not in it', async () => {
      const { list, arrive } = readsAgain();
      renderPage([], undefined, list);
      const alert = await screen.findByRole('alert');
      const star = screen.getByRole('button', { name: 'Star · 10' });
      const header = star.closest('header') as HTMLElement;
      const title = within(header).getByRole('heading', { name: 'node-ci' });
      const retry = async () => {
        await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
        arrive([]);
        await screen.findByText('Not in the Acme library yet');
      };

      // The row of the buttons is on the right: what comes after a button pushes it.
      await expectNoLayoutShift(retry, [title, star], { within: header, align: 'end' });

      const add = screen.getByRole('button', { name: 'Add to library' });
      expect(add).not.toHaveAttribute('aria-disabled');
      await userEvent.click(add);
      expect(await screen.findByRole('dialog')).toBeInTheDocument();
    });

    it('offers nothing to a person who cannot add', async () => {
      grant([]);
      renderPage(
        [],
        undefined,
        vi.fn().mockRejectedValue(new ScyllaError('', { code: 'INTERNAL' })),
      );

      await screen.findByRole('alert');
      for (const name of ['Add to library', 'Fork'])
        expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    });

    it('keeps the page and the alert while the library is read again, then shows the status', async () => {
      const { list, arrive } = readsAgain();
      renderPage([], undefined, list);
      const alert = await screen.findByRole('alert');
      const title = screen.getByRole('heading', { name: 'node-ci' });
      // The color of the frame changes with the content in it, not before.
      expect(alert.closest('section')).toHaveClass('transition-colors', 'duration-150');
      const retry = within(alert).getByRole('button', { name: 'Try again' });

      await userEvent.click(retry);
      await vi.waitFor(() => expect(retry).toHaveAttribute('aria-disabled', 'true'));
      expect(screen.getByRole('alert')).toBe(alert);
      expect(screen.getByRole('heading', { name: 'node-ci' })).toBe(title);

      arrive([linkedFragment]);
      expect(await screen.findByText('In the Acme library · linked v8')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'node-ci' })).toBe(title);
      expect(screen.getByRole('button', { name: 'Open in library' })).toBeInTheDocument();
      endTransitions();
      await vi.waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    });
  });

  it('names the package in the trail of the top bar, and forgets the name when it leaves', async () => {
    const { unmount } = renderPage();

    await vi.waitFor(() => expect(packageCrumbName()).toBe('node-ci'));
    unmount();
    expect(packageCrumbName()).toBeUndefined();
  });

  it('tells what the package needs before it is added', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: 'node-ci' })).toBeInTheDocument();
    expect(screen.getByText('Not in the Acme library yet')).toBeInTheDocument();
    const before = screen.getByRole('heading', { name: 'Before you add it' }).parentElement!;
    expect(within(before).getByText('NPM_TOKEN')).toBeInTheDocument();
  });

  it('adds the latest version linked, then opens it in the library', async () => {
    const { fragmentRepository } = renderPage();
    const navigator = installTestNavigator({ pathname: '/acme/marketplace/pnpm.node-ci' });
    teardown.push(navigator.restore);

    await userEvent.click(await screen.findByRole('button', { name: 'Add to library' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Needs 1 secret: NPM_TOKEN')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add v9 to library' }));

    expect(fragmentRepository.addFromMarketplace).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: 'ws-1',
        mode: 'linked',
        name: 'node-ci',
        version: expect.objectContaining({ number: 9 }),
        newer: [],
        author: { id: 'rem', name: 'Rem' },
      }),
    );
    await vi.waitFor(() => expect(navigator.navigate).toHaveBeenCalled());
    expect(navigator.navigate.mock.calls[0][0]).toMatch(/library\/added$/);
  });

  it('marks Cancel of the add dialog as a control that closes it', async () => {
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Add to library' }));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveAttribute(
      'data-dialog-dismiss',
    );
  });

  it('puts the buttons of the add dialog in the shared footer: stacked on a phone, sticky', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Add to library' }));
    const dialog = await screen.findByRole('dialog');

    const cancel = within(dialog).getByRole('button', { name: 'Cancel' });
    expect(cancel.closest('[data-slot=dialog-footer]')).not.toBeNull();
  });

  it('keeps the content of the add dialog while the dialog closes', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Add to library' }));
    const dialog = await screen.findByRole('dialog');
    const text = dialog.textContent;

    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(text).toContain('Needs 1 secret: NPM_TOKEN');
    expect(dialog.textContent).toBe(text);
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('refuses a name that the library already holds', async () => {
    renderPage([libraryFragment({ name: 'node-ci' })]);

    await userEvent.click(await screen.findByRole('button', { name: 'Fork' }));
    const dialog = await screen.findByRole('dialog');

    expect(
      within(dialog).getByText('The library already has a fragment named node-ci.'),
    ).toBeInTheDocument();
    const add = within(dialog).getByRole('button', { name: 'Add v9 to library' });
    await vi.waitFor(() => expect(add).not.toHaveAttribute('aria-disabled'));
    await userEvent.click(add);
    const name = within(dialog).getByLabelText('Name in the library');
    await vi.waitFor(() => expect(name).toHaveFocus());

    await userEvent.clear(name);
    await userEvent.click(add);
    expect(name).toHaveAccessibleDescription('Fill in this field.');
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  });

  it('opens the fragment of the library once the package is in it', async () => {
    renderPage([
      libraryFragment({
        source: {
          kind: 'linked',
          package: {
            packageId: 'pnpm.node-ci',
            publisher: 'pnpm',
            name: 'node-ci',
            verified: true,
          },
          addedAt: '',
          upstream: [],
          skipped: [],
        },
      }),
    ]);

    expect(await screen.findByText('In the Acme library · linked v8')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open in library' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add to library' })).not.toBeInTheDocument();
  });

  it('stars the package for the reader', async () => {
    const { marketplaceRepository } = renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Star · 10' }));

    expect(marketplaceRepository.setStar).toHaveBeenCalledWith('pnpm.node-ci', true);
    expect(await screen.findByRole('button', { name: 'Starred · 11' })).toBeInTheDocument();
  });

  it('sends one call for two presses, and keeps the look of the star during the call', async () => {
    const { marketplaceRepository } = renderPage();
    let answer: (value: unknown) => void = () => undefined;
    marketplaceRepository.setStar.mockReturnValue(new Promise(resolve => (answer = resolve)));
    const star = await screen.findByRole('button', { name: 'Star · 10' });

    await userEvent.click(star);
    expect(star).toHaveAttribute('aria-busy', 'true');
    expect(star).toBeEnabled();
    expect(star).not.toHaveAttribute('aria-disabled');
    await userEvent.click(star);

    expect(marketplaceRepository.setStar).toHaveBeenCalledOnce();
    answer(marketPackage({ starred: true, stars: 11 }));
    const starred = await screen.findByRole('button', { name: 'Starred · 11' });
    await vi.waitFor(() => expect(starred).not.toHaveAttribute('aria-busy'));
  });

  it('says why a package of the workspace takes no star of its members', async () => {
    const { marketplaceRepository } = renderPage([
      libraryFragment({
        publication: {
          packageId: 'pnpm.node-ci',
          name: 'node-ci',
          license: 'MIT',
          category: 'ci',
          versions: [1],
          autoPublish: false,
          deprecated: [],
          publishedAt: '2026-11-18T10:00:00Z',
          publishedBy: { id: 'rem', name: 'Rem' },
          stats: { stars: 12, pipelines: 0, workspaces: 0 },
        },
      } as Partial<FragmentEntity>),
    ]);
    const star = await screen.findByRole('button', { name: 'Star · 10' });
    await vi.waitFor(() =>
      expect(star).toHaveAccessibleDescription('You cannot star a package of your workspace.'),
    );

    await userEvent.click(star);

    expect(marketplaceRepository.setStar).not.toHaveBeenCalled();
  });

  it('opens the tab of a link, so that a copied link shows the same tab', async () => {
    const navigator = installTestNavigator({ pathname: PAGE, search: '?tab=readme' });
    teardown.push(navigator.restore);
    renderPage();

    expect(await screen.findByRole('tab', { name: 'Readme', selected: true })).toBeInTheDocument();
    expect(screen.getByText('Installs and tests.')).toBeInTheDocument();
  });

  it('writes the open tab in the URL, and names no tab for the overview, the default one', async () => {
    const navigator = installTestNavigator({ pathname: PAGE });
    teardown.push(navigator.restore);
    renderPage();

    await userEvent.click(await screen.findByRole('tab', { name: 'Readme' }));
    expect(navigator.navigate).toHaveBeenLastCalledWith(`${PAGE}?tab=readme`, { replace: true });
    expect(screen.getByRole('tab', { name: 'Readme', selected: true })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Overview' }));
    expect(navigator.navigate).toHaveBeenLastCalledWith(PAGE, { replace: true });
  });
});
