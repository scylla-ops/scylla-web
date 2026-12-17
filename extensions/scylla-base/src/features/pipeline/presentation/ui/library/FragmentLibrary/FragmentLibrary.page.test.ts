import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { contextStore } from '@platform/context';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import type { FragmentEntity } from '@base/features/pipeline/domain/entities/fragment.entity.ts';
import FragmentLibraryPage from './FragmentLibrary.page.svelte';

const fragment = (id: string, name: string, tags: string[], favorite = false): FragmentEntity => ({
  id,
  workspaceId: 'ws-1',
  name,
  description: `${name} for the crates.`,
  tags,
  author: { id: 'rem', name: 'Rem' },
  versions: [
    {
      number: 1,
      nodes: [{ id: 'fmt', deps: [], kind: 'exec', command: 'cargo', args: ['fmt'], env: [] }],
      parameters: [],
      changes: [],
      author: { id: 'rem', name: 'Rem' },
      publishedAt: '2026-01-01T10:00:00Z',
    },
  ],
  favorite,
  usages: [],
});

const PACKAGE = { packageId: 'pnpm.node-ci', publisher: 'pnpm', name: 'node-ci', verified: true };

/** Linked, with v2 of the publisher waiting. */
const linked: FragmentEntity = {
  ...fragment('f3', 'node-ci', ['node']),
  source: {
    kind: 'linked',
    package: PACKAGE,
    addedAt: '2026-01-01T10:00:00Z',
    upstream: [{ ...fragment('f3', 'node-ci', []).versions[0], number: 2 }],
    skipped: [],
  },
};

const forked: FragmentEntity = {
  ...fragment('f4', 'docker-build', ['docker']),
  source: {
    kind: 'forked',
    package: {
      ...PACKAGE,
      packageId: 'scylla.docker-buildx',
      publisher: 'scylla',
      name: 'docker-buildx',
    },
    addedAt: '2026-01-01T10:00:00Z',
    baseVersion: 4,
    upstream: null,
  },
};

const LIBRARY = [
  fragment('f1', 'rust-ci', ['rust', 'ci'], true),
  fragment('f2', 'docker-publish', ['docker']),
  linked,
  forked,
];

let teardown: Array<() => void> = [];

const renderPage = (fragments: FragmentEntity[]) => {
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({ pipeline: { fragmentRepository: { list: () => Promise.resolve(fragments) } } }),
  ];
  return render(FragmentLibraryPage);
};

const cardNames = () => screen.queryAllByRole('link').map(link => link.textContent?.trim());

beforeEach(() => contextStore.setState({ workspace: { id: 'ws-1', name: 'acme', slug: 'acme' } }));

afterEach(() => teardown.forEach(restore => restore()));

describe('FragmentLibraryPage', () => {
  it('shows a card for each fragment of the workspace', async () => {
    renderPage(LIBRARY);

    expect(await screen.findByRole('link', { name: 'rust-ci' })).toBeInTheDocument();
    expect(cardNames()).toEqual(['docker-publish', 'rust-ci']);
  });

  it('narrows the cards to a search, then to a tag', async () => {
    renderPage(LIBRARY);
    await screen.findByRole('link', { name: 'rust-ci' });

    await userEvent.type(
      screen.getByRole('searchbox', { name: 'Search the library' }),
      'docker',
    );
    expect(cardNames()).toEqual(['docker-publish']);

    await userEvent.clear(screen.getByRole('searchbox'));
    const tags = screen.getByRole('group', { name: 'Tags' });
    await userEvent.click(within(tags).getByRole('button', { name: 'rust' }));
    expect(cardNames()).toEqual(['rust-ci']);
  });

  it('keeps the favorites in their tab', async () => {
    renderPage(LIBRARY);
    await screen.findByRole('link', { name: 'rust-ci' });

    await userEvent.click(screen.getByRole('tab', { name: /Favorites/ }));

    expect(cardNames()).toEqual(['rust-ci']);
  });

  it('shows the fragments of the marketplace in the community tab, by source', async () => {
    renderPage(LIBRARY);
    await screen.findByRole('link', { name: 'rust-ci' });

    await userEvent.click(screen.getByRole('tab', { name: /Community/ }));
    expect(cardNames()).toEqual(['docker-build', 'node-ci']);
    expect(screen.getByText('v2 available on the marketplace')).toBeInTheDocument();

    const sources = screen.getByRole('group', { name: 'Source' });
    await userEvent.click(within(sources).getByRole('button', { name: /Update available/ }));
    expect(cardNames()).toEqual(['node-ci']);
  });

  it('tells how to fill an empty library', async () => {
    renderPage([]);

    expect(
      await screen.findByRole('heading', { name: 'The library is empty' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open a pipeline' })).toBeInTheDocument();
  });

  it('leads an empty community tab to the marketplace', async () => {
    renderPage([fragment('f1', 'rust-ci', ['rust'])]);
    await screen.findByRole('link', { name: 'rust-ci' });

    await userEvent.click(screen.getByRole('tab', { name: /Community/ }));

    const heading = screen.getByRole('heading', { name: 'No marketplace fragment yet' });
    const state = heading.closest<HTMLElement>('[data-slot="empty-state"]')!;
    expect(within(state).getByRole('button', { name: 'Browse marketplace' })).toBeInTheDocument();
  });

  it('tells that no fragment is a favorite and how to get one, with no action', async () => {
    renderPage([fragment('f2', 'docker-publish', ['docker'])]);
    await screen.findByRole('link', { name: 'docker-publish' });

    await userEvent.click(screen.getByRole('tab', { name: /Favorites/ }));

    const heading = screen.getByRole('heading', { name: 'No favorite yet' });
    const state = heading.closest<HTMLElement>('[data-slot="empty-state"]')!;
    expect(state).toHaveAttribute('data-size', 'compact');
    expect(
      within(state).getByText('Select the star of a fragment to keep it here.'),
    ).toBeInTheDocument();
    expect(within(state).queryByRole('button')).toBeNull();
  });

  it('clears the search and the tag of a search with no match, then focuses the search', async () => {
    renderPage(LIBRARY);
    await screen.findByRole('link', { name: 'rust-ci' });
    const tags = screen.getByRole('group', { name: 'Tags' });
    await userEvent.click(within(tags).getByRole('button', { name: 'rust' }));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search the library' }), 'docker');

    expect(screen.getByRole('heading', { name: 'No fragment matches' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));

    expect(cardNames()).toEqual(expect.arrayContaining(['rust-ci', 'docker-publish']));
    const search = screen.getByRole('searchbox', { name: 'Search the library' });
    expect(search).toHaveValue('');
    expect(search).toHaveFocus();
  });
});
