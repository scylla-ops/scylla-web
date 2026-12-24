import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { expectNoLayoutShift } from '@test/layout.ts';
import { focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type {
  FragmentEntity,
  FragmentVersion,
} from '@base/features/pipeline/domain/entities/fragment.entity.ts';
import FragmentDetailPage from './FragmentDetail.page.svelte';

const REM = { id: 'rem', name: 'Rem' };
const PACKAGE = { packageId: 'pnpm.node-ci', publisher: 'pnpm', name: 'node-ci', verified: true };

const version = (number: number, nodeVersion: string, ...nodes: string[]): FragmentVersion => ({
  number,
  nodes: ['install', ...nodes].map(id => ({
    id,
    deps: [],
    kind: 'exec' as const,
    command: 'pnpm',
    args: [id],
    env: [],
  })),
  parameters: [
    { key: 'NODE_VERSION', kind: 'literal', default: nodeVersion, description: 'Node.js.' },
  ],
  changes: [],
  author: { id: 'pnpm', name: 'pnpm' },
  publishedAt: '2026-10-01T10:00:00Z',
});

const usage = (pipelineName: string, values: Record<string, string> = {}) => ({
  pipelineId: pipelineName,
  pipelineName,
  projectId: 'store',
  projectName: 'store',
  version: 8,
  values,
});

const own: FragmentEntity = {
  id: 'f1',
  workspaceId: 'ws-1',
  name: 'rust-ci',
  description: 'Lint and tests.',
  tags: ['rust'],
  author: REM,
  versions: [{ ...version(1, '20'), author: REM }],
  favorite: false,
  usages: [],
};

const linked: FragmentEntity = {
  ...own,
  id: 'f2',
  name: 'node-ci',
  versions: [version(8, '20')],
  usages: [usage('api'), usage('legacy-web', { NODE_VERSION: '18' })],
  source: {
    kind: 'linked',
    package: PACKAGE,
    addedAt: '2026-10-01T10:00:00Z',
    upstream: [version(9, '22', 'audit')],
    skipped: [],
  },
};

const grant = (permissions: Permission[]) =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        {
          scope: PermissionScope.SYSTEM,
          scopeId: '',
          access: { kind: 'restricted', permissions },
        },
      ],
    },
  });

let teardown: Array<() => void> = [];

const pipeline = (name: string) => ({
  id: name,
  name,
  projectId: 'store',
  origin: { source: 'editor' },
});
const getMetadataByWorkspaceId = () =>
  Promise.resolve({ items: [pipeline('api'), pipeline('legacy-web')], nextToken: '' });

const renderPage = (
  fragment: FragmentEntity,
  pipelines = getMetadataByWorkspaceId,
  getById = vi.fn().mockResolvedValue(fragment),
) => {
  const cache = withQueryClient();
  const fragmentRepository = {
    getById,
    acceptUpstream: vi.fn().mockResolvedValue(fragment),
    publishToMarketplace: vi.fn().mockResolvedValue(fragment),
  };
  teardown = [
    cache.restore,
    withRegistry({
      pipeline: { fragmentRepository, pipelineRepository: { getMetadataByWorkspaceId: pipelines } },
      user: {
        userRepository: {
          getMe: () => Promise.resolve({ id: 'rem', username: 'rem', displayName: 'Rem' }),
        },
      },
    }),
  ];
  render(FragmentDetailPage, { fragmentId: fragment.id });
  return fragmentRepository;
};

beforeEach(() => {
  contextStore.setState({ workspace: { id: 'ws-1', name: 'Acme', slug: 'acme' } });
  grant([Permission.UPDATE_WORKSPACE]);
});

afterEach(() => teardown.forEach(restore => restore()));

describe('FragmentDetailPage', () => {
  it('shapes the loading state as the page: the nodes, then the cards, under the header', () => {
    const cache = withQueryClient();
    teardown = [
      cache.restore,
      withRegistry({
        pipeline: { fragmentRepository: { getById: vi.fn().mockReturnValue(new Promise(() => {})) } },
      }),
    ];
    render(FragmentDetailPage, { fragmentId: 'f-1' });

    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(document.querySelector('[data-slot="page-header"]')).not.toContainElement(skeleton);
    // The card of the nodes has the bar and the graph of the real card: a fixed height would not
    // follow the bar when it wraps.
    const nodes = skeleton.querySelector('[data-part="fragment-skeleton-nodes"]');
    expect(nodes).toHaveClass('shrink-0', 'skeleton-frame');
    expect(nodes?.children).toHaveLength(2);
    expect(nodes?.firstElementChild).toHaveClass('flex-wrap');
  });

  const ABSENT = 'This fragment is not in the library, or you cannot read it.';

  it.each(['NOT_FOUND', 'PERMISSION_DENIED'] as const)(
    'says that the fragment is not in the library, or that nobody shows it, for %s',
    async code => {
      renderPage(own, undefined, vi.fn().mockRejectedValue(new ScyllaError('raw text', { code })));

      expect(await screen.findByRole('alert')).toHaveTextContent(ABSENT);
    },
  );

  it('does not say that the fragment is not in the library when the server did not answer, and tries again in place', async () => {
    const error = new ScyllaError('raw text', { code: 'UNAVAILABLE' });
    let arrive: (value: unknown) => void = () => undefined;
    const getById = vi
      .fn()
      .mockRejectedValueOnce(error)
      .mockReturnValueOnce(new Promise(resolve => (arrive = resolve)));
    renderPage(own, undefined, getById);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(error.userMessage());
    expect(alert).not.toHaveTextContent('not in the library');
    const retry = within(alert).getByRole('button', { name: 'Try again' });
    await userEvent.click(retry);
    await waitFor(() => expect(retry).toHaveAttribute('aria-disabled', 'true'));
    expect(screen.getByRole('alert')).toBe(alert);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    arrive(own);
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('rust-ci');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows an error with no retry for a fragment with no version', async () => {
    renderPage({ ...own, versions: [] });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("We couldn't load the library");
    expect(within(alert).queryByRole('button')).not.toBeInTheDocument();
    // The header stays, with the kind of the page as its title and no action.
    const title = screen.getByRole('heading', { level: 1, name: 'Fragment' });
    expect(within(title.closest('header')!).queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows an admin what the upstream version changes, and accepts it', async () => {
    const repository = renderPage(linked);

    const card = (await screen.findByText('v9 is available from @pnpm')).closest(
      'div',
    )!.parentElement!;
    expect(within(card).getByText('New node: audit')).toBeInTheDocument();
    expect(within(card).getByText('NODE_VERSION default 20 → 22')).toBeInTheDocument();
    expect(within(card).getByText('1 of 2 pipelines can switch as is.')).toBeInTheDocument();
    expect(
      within(card).getByText(/pins NODE_VERSION=18 and keeps it: legacy-web/),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Accept v9 in the library' }));
    expect(repository.acceptUpstream).toHaveBeenCalledWith('f2', 9);
  });

  it('leaves the upstream decision to the admins', async () => {
    grant([]);
    renderPage(linked);

    expect(
      await screen.findByText(
        'Only the admins of the workspace accept or skip an upstream version.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Accept v9/ })).not.toBeInTheDocument();
  });

  it('searches the pipelines of the picker: Escape clears the text, then closes the dialog', async () => {
    renderPage(own);
    await userEvent.click(await screen.findByRole('button', { name: /Use in a pipeline/ }));
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('button', { name: 'api' });
    await focusSettled();
    const search = within(dialog).getByRole('searchbox', { name: 'Search pipelines…' });

    await userEvent.type(search, 'legacy');
    expect(within(dialog).queryByRole('button', { name: 'api' })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'legacy-web' })).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');

    expect(search).toHaveValue('');
    expect(within(dialog).getByRole('button', { name: 'api' })).toBeInTheDocument();
    expect(dialog).toHaveAttribute('data-state', 'open');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('keeps the box of the pipelines of the picker while they load, and with no match', async () => {
    let arrive: () => void = () => undefined;
    const ready = new Promise<void>(resolve => (arrive = resolve));
    renderPage(own, () => ready.then(getMetadataByWorkspaceId));
    await userEvent.click(await screen.findByRole('button', { name: /Use in a pipeline/ }));
    const dialog = await screen.findByRole('dialog');
    const status = await within(dialog).findByRole('status', { name: 'Loading the pipelines…' });
    const box = dialog.querySelector<HTMLElement>('[data-part="pipeline-choices"]')!;
    expect(box).toHaveClass('h-74', 'overflow-y-auto');
    expect(box).toContainElement(status);

    await expectNoLayoutShift(
      async () => {
        arrive();
        await within(dialog).findByRole('button', { name: 'api' });
      },
      box,
      { checkContent: false },
    );
    expect(within(dialog).queryByRole('status')).not.toBeInTheDocument();
    await focusSettled();

    await expectNoLayoutShift(
      () => userEvent.type(within(dialog).getByRole('searchbox'), 'zzz'),
      box,
      { checkContent: false },
    );
    expect(box).toHaveTextContent('No pipeline matches.');
  });

  it('says that the pipelines of the picker cannot load, not that none matches, and tries again', async () => {
    const load = vi
      .fn(getMetadataByWorkspaceId)
      .mockRejectedValueOnce(new ScyllaError('no', { code: 'PERMISSION_DENIED' }));
    renderPage(own, load);
    await userEvent.click(await screen.findByRole('button', { name: /Use in a pipeline/ }));
    const dialog = await screen.findByRole('dialog');

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent("We couldn't load the pipelines");
    expect(dialog.querySelector('[data-part="pipeline-choices"]')).toContainElement(alert);
    expect(within(dialog).queryByText('No pipeline matches.')).not.toBeInTheDocument();
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await within(dialog).findByRole('button', { name: 'api' })).toBeInTheDocument();
  });

  it('publishes a fragment of the workspace under its scope', async () => {
    const repository = renderPage(own);

    await userEvent.click(await screen.findByRole('button', { name: 'Publish to marketplace' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByDisplayValue('@acme/rust-ci')).toBeInTheDocument();
    expect(within(dialog).getByText('4 of 4 passed')).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Publish v1' }));
    expect(repository.publishToMarketplace).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'f1', version: 1, author: REM }),
    );
  });

  it('says that a version with a failed check cannot be published, and sends nothing', async () => {
    const leaking: FragmentEntity = {
      ...own,
      versions: [
        {
          ...own.versions[0],
          parameters: [{ key: 'API_TOKEN', kind: 'literal', default: 'abc', description: '' }],
        },
      ],
    };
    const repository = renderPage(leaking);

    await userEvent.click(await screen.findByRole('button', { name: 'Publish to marketplace' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Publish v1' }));

    const version = within(dialog).getByLabelText('Version');
    await vi.waitFor(() => expect(version).toHaveFocus());
    expect(version).toHaveAccessibleDescription(
      'This version cannot be published yet: see the checks below.',
    );
    expect(repository.publishToMarketplace).not.toHaveBeenCalled();
  });

  it('marks Cancel of the publish dialog as a control that closes it', async () => {
    renderPage(own);

    await userEvent.click(await screen.findByRole('button', { name: 'Publish to marketplace' }));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveAttribute(
      'data-dialog-dismiss',
    );
  });

  it('puts the buttons of the publish dialog in the shared footer', async () => {
    renderPage(own);

    await userEvent.click(await screen.findByRole('button', { name: 'Publish to marketplace' }));
    const dialog = await screen.findByRole('dialog');

    const cancel = within(dialog).getByRole('button', { name: 'Cancel' });
    expect(cancel.closest('[data-slot=dialog-footer]')).not.toBeNull();
  });

  it('puts Close of the compare dialog in the shared footer', async () => {
    renderPage(linked);

    await userEvent.click(await screen.findByRole('button', { name: 'Compare v8 and v9' }));
    const dialog = await screen.findByRole('dialog');

    const close = within(dialog)
      .getAllByRole('button', { name: 'Close' })
      .find(button => button.dataset.variant === 'outline');
    expect(close).toHaveAttribute('data-dialog-dismiss');
    expect(close?.closest('[data-slot=dialog-footer]')).not.toBeNull();
  });

  it.each([
    ['compare', linked, 'Compare v8 and v9', 'node-ci'],
    ['publish', own, 'Publish to marketplace', 'rust-ci'],
    ['picker', own, 'From a pipeline…', 'Publish rust-ci v2'],
  ] as const)('keeps the title and the content of the %s dialog while it closes', async (_, fragment, action, name) => {
    renderPage(fragment);
    await userEvent.click(await screen.findByRole('button', { name: action }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(dialog).not.toHaveTextContent('Loading'));
    const text = dialog.textContent;

    await userEvent.keyboard('{Escape}');

    expect(text).toContain(name);
    expect(dialog.textContent).toBe(text);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('fades the page in one time when the fragment comes: its cards have no motion of their own', async () => {
    renderPage(own);
    const versions = await screen.findByRole('heading', { name: 'Versions' });

    await waitFor(() => {
      const animated = vi.mocked(Element.prototype.animate).mock.contexts as Element[];
      const cards = animated.filter(element => element.matches('[data-slot="card"]'));
      expect(cards).toHaveLength(0);
      expect(animated.filter(element => element.contains(versions))).toHaveLength(1);
      // The header has no motion.
      expect(animated.filter(element => element.querySelector('h1'))).toHaveLength(0);
    });
  });

  it('lists the parameters in a table of the app, and a long description wraps', async () => {
    const description =
      'The version of Node.js that installs the dependencies and runs the tests of the store.';
    renderPage({
      ...own,
      versions: [
        {
          ...version(1, '20'),
          author: REM,
          parameters: [
            { key: 'NODE_VERSION', kind: 'literal', default: '20', description },
            { key: 'NPM_TOKEN', kind: 'secret' },
          ],
        },
      ],
    });

    const head = await screen.findByRole('columnheader', { name: 'Default' });
    const table = head.closest<HTMLElement>('[data-slot="table"]');
    expect(table).not.toBeNull();
    expect(table).toHaveAttribute('data-density', 'default');
    expect(
      within(table!)
        .getAllByRole('columnheader')
        .map(column => column.textContent?.trim()),
    ).toEqual(['Name', 'Default', 'Description']);
    const cell = within(table!).getByRole('cell', { name: description });
    expect(cell).toHaveAttribute('data-slot', 'table-cell');
    expect(cell).toHaveClass('whitespace-normal');
    expect(cell).not.toHaveClass('whitespace-nowrap');
    expect(within(table!).getByRole('cell', { name: 'Secret · required' })).toBeInTheDocument();
  });

  it('shows no separator dot in the byline when the description is empty', async () => {
    renderPage(own);
    expect(await screen.findByText('Lint and tests. · by Rem')).toBeInTheDocument();
    teardown.forEach(restore => restore());

    renderPage({ ...own, description: '' });
    expect(await screen.findByText('by Rem')).toBeInTheDocument();
  });
});
