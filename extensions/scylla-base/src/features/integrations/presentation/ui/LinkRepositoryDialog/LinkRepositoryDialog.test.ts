import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { expectNoLayoutShift } from '@test/layout.ts';
import { focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type {
  ProviderRepository,
  VcsConnectionEntity,
} from '@base/features/integrations/domain/entities/vcs-connection.entity.ts';
import LinkRepositoryDialog from './LinkRepositoryDialog.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const connection = (patch: Partial<VcsConnectionEntity> = {}): VcsConnectionEntity => ({
  id: 'c-1',
  workspaceId: 'ws-1',
  provider: 'github',
  account: 'acme',
  accountKind: 'organization',
  avatarUrl: '',
  state: 'active',
  stateReason: '',
  deliveryMode: 'webhook',
  pollIntervalSeconds: 120,
  allRepositories: false,
  repositoryCount: 3,
  projectCount: 1,
  scopes: [],
  missingPermissions: [],
  settingsUrl: 'https://github.com/organizations/acme/settings/installations/1',
  createdBy: 'u-1',
  createdAt: '2026-11-01T00:00:00.000Z',
  ...patch,
});

const repository = (patch: Partial<ProviderRepository> = {}): ProviderRepository => ({
  externalId: '7',
  fullName: 'acme/api',
  webUrl: 'https://github.com/acme/api',
  defaultBranch: 'main',
  private: true,
  role: '',
  ...patch,
});

const REPOSITORIES = [
  repository(),
  repository({ externalId: '8', fullName: 'acme/apidocs', private: false, defaultBranch: 'gh-pages' }),
  repository({ externalId: '9', fullName: 'acme/api-mocks', linkedProjectId: 'p-2' }),
];

let teardown: Array<() => void> = [];
let connections: Record<string, ReturnType<typeof vi.fn>>;
let links: Record<string, ReturnType<typeof vi.fn>>;
const onOpenChange = vi.fn();

const setUp = ({
  workspaceConnections = [connection()],
  repositories = REPOSITORIES,
  connectionsReady = Promise.resolve(),
  repositoriesReady = Promise.resolve(),
  firstConnectionsError,
}: {
  workspaceConnections?: VcsConnectionEntity[];
  repositories?: ProviderRepository[];
  connectionsReady?: Promise<void>;
  repositoriesReady?: Promise<void>;
  /** The first read of the connections fails, the next ones do not. */
  firstConnectionsError?: ScyllaError;
} = {}) => {
  connections = {
    listByWorkspace: vi.fn(() => connectionsReady.then(() => workspaceConnections)),
    listRepositories: vi.fn(({ search }: { search: string }) =>
      repositoriesReady.then(() => ({
        repositories: repositories.filter(item => item.fullName.includes(search)),
        nextPageToken: '',
      })),
    ),
  };
  if (firstConnectionsError) {
    connections.listByWorkspace.mockRejectedValueOnce(firstConnectionsError);
  }
  links = {
    link: vi.fn().mockResolvedValue({ projectId: 'p-1', fullName: 'acme/api' }),
  };
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({
      integrations: { vcsConnectionRepository: connections, repositoryLinkRepository: links },
      project: {
        projectRepository: {
          getByWorkspaceId: vi.fn().mockResolvedValue({ items: [{ id: 'p-2', name: 'Mocks' }] }),
        },
      },
    }),
  ];
  render(LinkRepositoryDialog, {
    open: true,
    onOpenChange,
    projectId: 'p-1',
    workspaceId: 'ws-1',
    workspaceSlug: 'acme',
    canViewIntegrations: true,
  });
};

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  cleanup();
  teardown.forEach(restore => restore());
});

describe('Link a repository dialog', () => {
  it('lists the repositories of the first active connection; one of another project cannot be picked', async () => {
    setUp({
      workspaceConnections: [
        connection({ id: 'c-0', provider: 'gitlab', account: 'bot', state: 'needs_attention' }),
        connection(),
      ],
    });

    const api = await screen.findByRole('radio', { name: 'acme/api' });
    expect(api).toHaveAccessibleDescription('Private · default branch main');
    expect(screen.getByRole('combobox', { name: 'Connection' })).toHaveTextContent(
      'acme · github.com',
    );
    expect(connections.listRepositories).toHaveBeenCalledWith({
      projectId: 'p-1',
      connectionId: 'c-1',
      search: '',
    });
    expect(screen.getByRole('radio', { name: 'acme/apidocs' })).toHaveAccessibleDescription(
      'Public · default branch gh-pages',
    );
    const taken = screen.getByRole('radio', { name: 'acme/api-mocks' });
    expect(taken).toBeDisabled();
    await waitFor(() =>
      expect(taken).toHaveAccessibleDescription(
        'Private · default branch main · linked to the project Mocks',
      ),
    );
    expect(screen.getByRole('link', { name: /Configure on GitHub/ })).toHaveAttribute(
      'href',
      'https://github.com/organizations/acme/settings/installations/1',
    );
  });

  it('tells whose repositories a GitHub connection shows, and not for GitLab', async () => {
    const only = /^Only the repositories that the person who connected the account can access/;
    setUp();
    await screen.findByRole('radio', { name: 'acme/api' });
    expect(screen.getByText(only)).toBeInTheDocument();
    cleanup();
    teardown.forEach(restore => restore());

    setUp({ workspaceConnections: [connection({ provider: 'gitlab', account: 'bot' })] });
    await screen.findByRole('radio', { name: 'acme/api' });
    expect(screen.queryByText(only)).not.toBeInTheDocument();
  });

  it('asks for a repository when none is chosen, and shows it on the list', async () => {
    setUp();
    const api = await screen.findByRole('radio', { name: 'acme/api' });
    await focusSettled();

    await userEvent.click(screen.getByRole('button', { name: 'Link repository' }));

    await waitFor(() => expect(api).toHaveFocus());
    expect(screen.getByRole('radiogroup', { name: 'Repository' })).toHaveAccessibleDescription(
      'Choose a repository.',
    );
    expect(links.link).not.toHaveBeenCalled();

    await userEvent.click(screen.getByText('acme/api'));
    expect(screen.getByRole('radiogroup', { name: 'Repository' })).not.toHaveAttribute(
      'data-invalid',
    );
  });

  it('links the chosen repository, then closes', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click(await screen.findByText('acme/api'));
    expect(screen.getByRole('radio', { name: 'acme/api' })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Link repository' }));

    await waitFor(() =>
      expect(links.link).toHaveBeenCalledWith({
        projectId: 'p-1',
        connectionId: 'c-1',
        externalId: '7',
      }),
    );
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('shows the refusal of the server under the list, and keeps the dialog open', async () => {
    setUp();
    const user = userEvent.setup();
    links.link.mockRejectedValue(
      new ScyllaError('linked', {
        code: 'FAILED_PRECONDITION',
        raw: true,
        reason: 'REPOSITORY_ALREADY_LINKED',
      }),
    );

    await user.click(await screen.findByText('acme/apidocs'));
    await user.click(screen.getByRole('button', { name: 'Link repository' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This project already has a repository. Unlink it first.',
    );
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('searches on the provider after a pause in the typing', async () => {
    setUp();
    const user = userEvent.setup();
    await screen.findByRole('radio', { name: 'acme/api' });
    await focusSettled();

    await user.type(screen.getByRole('searchbox', { name: 'Find a repository' }), 'docs');

    await waitFor(() =>
      expect(connections.listRepositories).toHaveBeenCalledWith({
        projectId: 'p-1',
        connectionId: 'c-1',
        search: 'docs',
      }),
    );
    expect(connections.listRepositories).toHaveBeenCalledTimes(2);
  });

  it('clears the search on Escape and stays open, then closes on the next Escape', async () => {
    setUp();
    const user = userEvent.setup();
    await screen.findByRole('radio', { name: 'acme/api' });
    await focusSettled();
    const search = screen.getByRole('searchbox', { name: 'Find a repository' });
    await user.type(search, 'docs');

    await user.keyboard('{Escape}');

    expect(search).toHaveValue('');
    expect(search).toHaveFocus();
    expect(onOpenChange).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('says that no provider is connected, and points to Integrations', async () => {
    setUp({ workspaceConnections: [] });

    expect(
      await screen.findByText(
        'No Git provider is connected to this workspace. An admin of the workspace connects GitHub or GitLab in Integrations.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open Integrations' })).toHaveAttribute(
      'href',
      '/acme/settings/integrations',
    );
    expect(connections.listRepositories).not.toHaveBeenCalled();
  });

  it('keeps the labels, the list box and the footer in one place in each state', async () => {
    let connectionsArrive: () => void = () => undefined;
    let repositoriesArrive: () => void = () => undefined;
    setUp({
      connectionsReady: new Promise(resolve => (connectionsArrive = resolve)),
      repositoriesReady: new Promise(resolve => (repositoriesArrive = resolve)),
    });
    const user = userEvent.setup();

    const status = await screen.findByRole('status', { name: 'Loading…' });
    // A label names a control, and the select is not there yet.
    expect(screen.getByText('Connection').tagName).toBe('SPAN');
    const box = document.querySelector<HTMLElement>('[data-part="repository-list"]')!;
    expect(box).toHaveClass('h-64');
    expect(box).toContainElement(status);
    const watched = [box, screen.getByRole('button', { name: 'Link repository' })];

    await expectNoLayoutShift(
      async () => {
        connectionsArrive();
        await screen.findByRole('combobox', { name: 'Connection' });
      },
      watched,
      { checkContent: false, align: 'end' },
    );
    // The same skeleton waits for the repositories: it does not start again.
    expect(screen.getByRole('status', { name: 'Loading…' })).toBe(status);

    repositoriesArrive();
    await screen.findByRole('radio', { name: 'acme/api' });
    await focusSettled();
    expect(watched[0]).toBeInTheDocument();
    expect(watched[1]).toBeInTheDocument();
    expect(box).toContainElement(screen.getByRole('radio', { name: 'acme/api' }));

    await user.type(screen.getByRole('searchbox', { name: 'Find a repository' }), 'zzz');

    const empty = await screen.findByText('No repository matches.');
    expect(box).toContainElement(empty);
    expect(empty).toHaveAttribute('role', 'status');
    expect(watched[1]).toBeInTheDocument();
  });

  it('has the height of its largest state, also with no connection', async () => {
    setUp({ workspaceConnections: [] });
    await screen.findByRole('link', { name: 'Open Integrations' });

    expect(screen.getByRole('dialog').getAttribute('style')).toContain('--dialog-stable');
    // The form takes the free height: its footer stays at the bottom of the dialog.
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    expect(cancel.closest('form')).toHaveClass('flex-1');
    const card = screen.getByRole('link', { name: 'Open Integrations' }).parentElement!;
    expect(card.parentElement).toHaveClass('flex-1', 'justify-center');
  });

  const refused = () => new ScyllaError('no', { code: 'PERMISSION_DENIED' });

  it('says that the connections cannot load, not that there is none, and tries again', async () => {
    setUp({ firstConnectionsError: refused() });
    const user = userEvent.setup();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("We couldn't load the connections");
    expect(screen.queryByText(/No Git provider is connected/)).not.toBeInTheDocument();
    await user.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('radio', { name: 'acme/api' })).toBeInTheDocument();
    expect(connections.listByWorkspace).toHaveBeenCalledTimes(2);
  });

  it('says that the repositories cannot load in the box of the list, and tries again', async () => {
    setUp();
    connections.listRepositories.mockRejectedValueOnce(refused());
    const user = userEvent.setup();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("We couldn't load the repositories");
    expect(document.querySelector('[data-part="repository-list"]')).toContainElement(alert);
    expect(screen.queryByText("The connection can't see a repository.")).not.toBeInTheDocument();
    await user.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('radio', { name: 'acme/api' })).toBeInTheDocument();
  });

  it('keeps the error of a search while it runs again, not the rows of the last search', async () => {
    setUp();
    const user = userEvent.setup();
    await screen.findByRole('radio', { name: 'acme/api' });
    await focusSettled();
    connections.listRepositories.mockRejectedValueOnce(refused());
    await user.type(screen.getByRole('searchbox', { name: 'Find a repository' }), 'docs');
    const alert = await screen.findByRole('alert');
    connections.listRepositories.mockReturnValueOnce(new Promise(() => {}));

    const retry = within(alert).getByRole('button', { name: 'Try again' });
    await user.click(retry);

    await waitFor(() => expect(retry).toHaveAttribute('aria-disabled', 'true'));
    expect(alert).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });
});
