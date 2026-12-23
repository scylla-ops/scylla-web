import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { expectNoLayoutShift } from '@test/layout.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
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
) => {
  const cache = withQueryClient();
  const fragmentRepository = {
    list: vi.fn().mockResolvedValue(fragments),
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
  it('shapes the loading state as the page: the header, the tabs, the overview and its cards', () => {
    renderPage([], vi.fn().mockReturnValue(new Promise(() => {})));

    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    expect(screen.getAllByRole('status')).toHaveLength(1);
    // The tile, two lines and two buttons; the tabs; the overview and three cards.
    expect(skeleton.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(10);
    expect(skeleton.querySelector('[data-part="package-skeleton-overview"]')).toBeInTheDocument();
    expect(skeleton.querySelectorAll('[data-part="package-skeleton-card"]')).toHaveLength(3);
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

  it('keeps the room of three lines under the name of the add dialog, and never cuts an issue', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Add to library' }));
    const dialog = await screen.findByRole('dialog');
    const name = within(dialog).getByRole('textbox', { name: 'Name in the library' });
    const hint = name.nextElementSibling!;
    expect(hint).toHaveClass('min-h-12');
    const first = hint.textContent;

    await expectNoLayoutShift(() => userEvent.type(name, ' !'), hint, { checkContent: false });

    expect(hint.textContent).not.toBe(first);
    const issue = hint.querySelector('.text-destructive')!;
    expect(issue.textContent?.trim()).toBe(hint.textContent?.trim());
    expect(hint.outerHTML).not.toMatch(/line-clamp|truncate/);
    expect(hint).toHaveAttribute('title', hint.textContent);
  });

  it('refuses a name that the library already holds', async () => {
    renderPage([libraryFragment({ name: 'node-ci' })]);

    await userEvent.click(await screen.findByRole('button', { name: 'Fork' }));
    const dialog = await screen.findByRole('dialog');

    expect(
      within(dialog).getByText('The library already has a fragment named node-ci.'),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add v9 to library' })).toBeDisabled();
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
