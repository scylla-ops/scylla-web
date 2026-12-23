import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { CARD_LAYOUT_WIDTH_PX, cardLayoutWidthOf } from '@scylla/ui';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { installTestNavigator } from '@test/navigator.ts';
import { sizeListSkeletons, skeletonCardHeights } from '@test/layout.ts';
import { findFloating, render, withQueryClient, withRegistry } from '@test/render.ts';
import type { VcsConnectionEntity } from '@base/features/integrations/domain/entities/vcs-connection.entity.ts';
import type { VcsProviderInfo } from '@base/features/integrations/domain/structs/vcs-provider.struct.ts';
import IntegrationsPage from './Integrations.page.svelte';
import {
  CONNECTION_SKELETON_CARD_PX,
  connectionColumns,
  type ConnectionCells,
} from './connection-table.columns.ts';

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
  repositoryCount: 12,
  projectCount: 4,
  scopes: [],
  missingPermissions: [],
  settingsUrl: 'https://github.com/organizations/acme/settings/installations/1',
  createdBy: 'u-1',
  createdAt: new Date(Date.now() - 120_000).toISOString(),
  ...patch,
});

const PROVIDERS: VcsProviderInfo[] = [
  { provider: 'github', available: true, unavailableReason: '', webUrl: 'https://github.com' },
  { provider: 'gitlab', available: true, unavailableReason: '', webUrl: 'https://gitlab.com' },
];

let teardown: Array<() => void> = [];
let repository: Record<string, ReturnType<typeof vi.fn>>;
let navigate: ReturnType<typeof installTestNavigator>['navigate'];

const setUp = (
  permissions: Permission[],
  {
    connections = [] as VcsConnectionEntity[],
    providers = PROVIDERS,
    search = '',
    providersLoad,
    connectionsFail = false,
    connectionsLoad,
  }: {
    connections?: VcsConnectionEntity[];
    providers?: VcsProviderInfo[];
    search?: string;
    /** The answer of the server for the providers, when the test holds it. */
    providersLoad?: Promise<VcsProviderInfo[]>;
    /** The first read of the connections fails. */
    connectionsFail?: boolean;
    /** The answer of the server for the connections, when the test holds it. */
    connectionsLoad?: Promise<VcsConnectionEntity[]>;
  } = {},
) => {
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
  contextStore.setState({ workspace: { id: 'ws-1', name: 'Acme', slug: 'acme' } });
  repository = {
    getProviders: providersLoad
      ? vi.fn().mockReturnValue(providersLoad)
      : vi.fn().mockResolvedValue(providers),
    listByWorkspace: connectionsLoad
      ? vi.fn().mockReturnValue(connectionsLoad)
      : connectionsFail
      ? vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue(connections)
      : vi.fn().mockResolvedValue(connections),
    startGitHubInstall: vi.fn().mockResolvedValue({
      installUrl: 'https://github.com/apps/scylla/installations/new?state=s-1',
      expiresAt: '',
    }),
    deleteById: vi.fn().mockResolvedValue(undefined),
  };
  const cache = withQueryClient();
  const navigator = installTestNavigator({ pathname: '/acme/settings/integrations', search });
  navigate = navigator.navigate;
  teardown = [
    cache.restore,
    navigator.restore,
    withRegistry({ integrations: { vcsConnectionRepository: repository } }),
  ];
  render(IntegrationsPage);
};

const VIEWER = [Permission.VIEW_INTEGRATIONS];
const ADMIN = [Permission.VIEW_INTEGRATIONS, Permission.MANAGE_VCS_CONNECTIONS];

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  // Unmounted first: a tooltip still reads the ResizeObserver stub of the setup.
  cleanup();
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
  vi.unstubAllGlobals();
});

describe('Integrations page', () => {
  it('shapes the loading state of the connections as their table, with two rows', () => {
    setUp(ADMIN, { connectionsLoad: new Promise(() => {}) });

    const skeleton = document.querySelector('[data-slot="list-skeleton"]');
    expect(skeleton).toHaveAttribute('data-variant', 'table');
    const rows = skeleton!.querySelectorAll<HTMLElement>('[data-part="list-skeleton-row"]');
    expect([...rows].map(row => row.style.height)).toEqual(['56px', '56px']);
  });

  it('shows skeleton cards of the height of the real ones, below the width where the table is cards', () => {
    const limit = cardLayoutWidthOf(connectionColumns({} as ConnectionCells));
    expect(CARD_LAYOUT_WIDTH_PX).toBe(limit);

    sizeListSkeletons(limit - 1);
    setUp(ADMIN, { connectionsLoad: new Promise(() => {}) });
    expect(skeletonCardHeights()).toEqual(Array(2).fill(`${CONNECTION_SKELETON_CARD_PX}px`));
    cleanup();

    sizeListSkeletons(limit);
    setUp(ADMIN, { connectionsLoad: new Promise(() => {}) });
    expect(skeletonCardHeights()).toEqual([]);
  });

  it('shows the providers, the later ones disabled, and the empty state with no connection', async () => {
    setUp(ADMIN);

    expect(await screen.findByText('No Git provider connected')).toBeInTheDocument();
    const cards = within(screen.getByRole('region', { name: 'Providers' }));
    expect(cards.getByRole('button', { name: 'Connect GitHub' })).not.toHaveAttribute(
      'aria-disabled',
    );
    expect(cards.getByRole('button', { name: 'Connect GitLab' })).not.toHaveAttribute(
      'aria-disabled',
    );
    expect(screen.getByText('GitHub Enterprise Server')).toBeInTheDocument();
    expect(screen.getByText('GitLab self-managed')).toBeInTheDocument();
    expect(screen.getAllByText('Later')).toHaveLength(2);
    for (const button of screen.getAllByRole('button', { name: 'Not available yet' })) {
      expect(button).toBeDisabled();
    }
  });

  it('shows a compact error in the connections section, and keeps it in place while "Try again" runs', async () => {
    setUp(ADMIN, { connectionsFail: true });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('data-size', 'compact');
    expect(within(alert).getByRole('heading', { level: 3 })).toBeInTheDocument();
    let answer!: (value: VcsConnectionEntity[]) => void;
    repository.listByWorkspace.mockReturnValueOnce(
      new Promise<VcsConnectionEntity[]>(resolve => (answer = resolve)),
    );

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('alert')).toBe(alert);
    expect(within(alert).getByRole('button', { name: 'Try again' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    answer([]);
    expect(await screen.findByText('No Git provider connected')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('offers each available provider in the empty list of an admin, and opens its dialog', async () => {
    setUp(ADMIN, {
      providers: [
        { ...PROVIDERS[0], available: false, unavailableReason: 'APP_MISSING' },
        PROVIDERS[1],
      ],
    });
    const connections = within(screen.getByRole('region', { name: 'Connections' }));

    const heading = await connections.findByRole('heading', { name: 'No Git provider connected' });
    const state = within(heading.closest<HTMLElement>('[data-slot="empty-state"]')!);
    expect(
      state.getByText(
        'Connect GitHub or GitLab, then link a repository to a project in the project settings.',
      ),
    ).toBeInTheDocument();
    await userEvent.click(await state.findByRole('button', { name: 'Connect GitLab' }));
    expect(state.queryByRole('button', { name: 'Connect GitHub' })).not.toBeInTheDocument();
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('offers no provider in the empty list before the server tells which it has', async () => {
    let answer = (_providers: VcsProviderInfo[]) => {};
    setUp(ADMIN, { providersLoad: new Promise(resolve => (answer = resolve)) });
    const connections = within(screen.getByRole('region', { name: 'Connections' }));

    const heading = await connections.findByRole('heading', { name: 'No Git provider connected' });
    const state = within(heading.closest<HTMLElement>('[data-slot="empty-state"]')!);
    expect(state.queryByRole('button')).not.toBeInTheDocument();

    answer([{ ...PROVIDERS[0], available: false, unavailableReason: 'APP_MISSING' }, PROVIDERS[1]]);

    expect(await state.findByRole('button', { name: 'Connect GitLab' })).toBeInTheDocument();
    expect(state.queryByRole('button', { name: 'Connect GitHub' })).not.toBeInTheDocument();
  });

  it('tells a reader who may not connect a provider, with no button in the empty list', async () => {
    setUp(VIEWER);
    const connections = within(screen.getByRole('region', { name: 'Connections' }));

    const heading = await connections.findByRole('heading', { name: 'No Git provider connected' });
    const state = within(heading.closest<HTMLElement>('[data-slot="empty-state"]')!);
    expect(
      state.getByText('Only the admins of the workspace can connect a Git provider.'),
    ).toBeInTheDocument();
    expect(state.queryByRole('button')).toBeNull();
  });

  it('keeps the connect buttons inert for a reader who cannot manage the connections', async () => {
    setUp(VIEWER, { connections: [connection()] });
    const user = userEvent.setup();

    await screen.findByText('acme');
    const add = screen.getByRole('button', { name: 'Add an account' });
    expect(add).toHaveAttribute('aria-disabled', 'true');
    await user.click(add);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Actions for acme' }));
    expect(await findFloating('menuitem', 'Configure on GitHub')).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Disconnect' })).not.toBeInTheDocument();
  });

  it('shows no menu for a connection with no action, and keeps its place', async () => {
    setUp(VIEWER, { connections: [connection({ settingsUrl: '' })] });

    const row = (await screen.findByText('acme')).closest('tr')!;
    expect(within(row).queryByRole('button', { name: 'Actions for acme' })).not.toBeInTheDocument();
    expect(row.querySelector('[data-slot="row-actions"]')?.lastElementChild).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('says why a provider cannot be connected on this server', async () => {
    setUp(ADMIN, {
      providers: [
        { ...PROVIDERS[0], available: false, unavailableReason: 'APP_MISSING' },
        PROVIDERS[1],
      ],
    });

    const cards = within(screen.getByRole('region', { name: 'Providers' }));
    const button = await cards.findByRole('button', { name: 'Connect GitHub' });
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'true'));
    expect(button).toHaveAccessibleDescription(
      'This server has no GitHub App. An admin of the instance must create it.',
    );
  });

  it('shows the account, the repositories, the event mode and the state of each connection', async () => {
    setUp(ADMIN, {
      connections: [
        connection(),
        connection({
          id: 'c-2',
          provider: 'gitlab',
          account: 'scylla-bot',
          accountKind: 'service_account',
          repositoryCount: 8,
          deliveryMode: 'polling',
          tokenExpiresAt: '2099-11-01T00:00:00.000Z',
        }),
        connection({
          id: 'c-3',
          account: 'lea-martin',
          accountKind: 'user',
          allRepositories: true,
          state: 'suspended',
          stateReason: 'APP_SUSPENDED',
        }),
      ],
    });

    const row = async (account: string) =>
      (await screen.findByText(account)).closest('[data-part="data-table-row"]') as HTMLElement;

    const acme = await row('acme');
    expect(within(acme).getByText('Organization · connected 2 min. ago')).toBeInTheDocument();
    expect(within(acme).getByText('12 repositories')).toBeInTheDocument();
    expect(within(acme).getByText('Webhooks').parentElement).not.toHaveAttribute('title');
    expect(within(acme).getByText('Active')).toBeInTheDocument();
    // The events are the second line of the repositories, not a column.
    expect(screen.queryByRole('columnheader', { name: 'Events' })).not.toBeInTheDocument();
    expect(within(acme).getByText('Webhooks').closest('td')).toBe(
      within(acme).getByText('12 repositories').closest('td'),
    );

    const bot = await row('scylla-bot');
    expect(within(bot).getByText('8 projects')).toBeInTheDocument();
    const events = within(bot).getByTitle('Scylla polls the repositories every 2 min');
    expect(within(events).getByText('Every 2 min')).toHaveClass('truncate');
    expect(within(bot).getByText(/^Expires on /)).toBeInTheDocument();

    const lea = await row('lea-martin');
    expect(within(lea).getByText('All repositories')).toBeInTheDocument();
    expect(within(lea).getByText('Suspended')).toBeInTheDocument();
    expect(
      within(lea).getByText('An owner suspended the Scylla App on lea-martin.'),
    ).toBeInTheDocument();
  });

  it('keeps the kind of the account on one line in a row, which keeps its height', async () => {
    setUp(ADMIN, { connections: [connection()] });

    const caption = (await screen.findByText('acme'))
      .closest('tr')!
      .querySelector('[data-slot="tooltip-trigger"]');
    expect(caption).toHaveTextContent('Organization · connected 2 min. ago');
    expect(caption).toHaveClass('truncate', 'in-[tr]:whitespace-nowrap');
  });

  it('keeps the state and the expiry of a token in 36 px, with no padding in the cell', async () => {
    setUp(ADMIN, {
      connections: [
        connection({
          provider: 'gitlab',
          account: 'scylla-bot',
          tokenExpiresAt: '2099-11-01T00:00:00.000Z',
        }),
      ],
    });

    const expiry = await screen.findByText(/^Expires on /);
    const state = expiry.closest('[data-part="connection-state"]');
    expect(state).toContainElement(screen.getByText('Active'));
    expect(state).toHaveClass('gap-0.5');
    expect(state?.parentElement?.className).not.toMatch(/(^|\s)p[ytb]?-/);
  });

  it('cuts a long expiry in a row, and gives the whole text in its title', async () => {
    setUp(ADMIN, {
      connections: [
        connection({
          provider: 'gitlab',
          account: 'scylla-bot',
          tokenExpiresAt: '2099-11-01T00:00:00.000Z',
        }),
      ],
    });

    const expiry = await screen.findByText(/^Expires on /);
    expect(expiry).toHaveClass('max-w-full', 'in-[tr]:truncate');
    expect(expiry).toHaveAttribute('title', expiry.textContent);
    expect(expiry.closest('[data-part="connection-state"]')).toHaveClass('max-w-full', 'min-w-0');
  });

  it('shows the uninstalled App in a banner and on its row, with a way to install it again', async () => {
    setUp(ADMIN, {
      connections: [
        connection({ state: 'disconnected', stateReason: 'APP_UNINSTALLED', projectCount: 4 }),
      ],
    });

    const banner = await screen.findByRole('alert');
    expect(banner).toHaveTextContent(
      'The GitHub App was uninstalled from acme. Reports, triggers and checkouts stopped.',
    );
    expect(banner).toHaveTextContent('Reports, triggers and checkouts stopped for 4 projects.');
    expect(screen.getByText('Disconnected')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Install again' })).toHaveLength(2);

    await userEvent.setup().click(within(banner).getByRole('button', { name: 'Install again' }));
    expect(await screen.findByRole('dialog', { name: 'Connect GitHub' })).toBeInTheDocument();
  });

  it('lists the permissions of the App, then sends the browser to GitHub to install it', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    setUp(ADMIN);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Connect GitHub' }));
    const dialog = await screen.findByRole('dialog', { name: 'Connect GitHub' });
    expect(
      within(dialog).getByText('Read your code, for the checkout and the pipeline files'),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('Write checks on your commits')).toBeInTheDocument();
    expect(within(dialog).getByText('Checks: write')).toBeInTheDocument();
    expect(within(dialog).queryByText(/statuses/i)).not.toBeInTheDocument();
    expect(within(dialog).getByText('Read pull requests')).toBeInTheDocument();
    expect(
      within(dialog).getByText('Manage branch rules, only for "Block the merge"'),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('Administration: write')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Continue on GitHub' }));

    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith(
        'https://github.com/apps/scylla/installations/new?state=s-1',
      ),
    );
    expect(repository.startGitHubInstall).toHaveBeenCalledWith('ws-1');
  });

  it('asks before a disconnect, with the projects that stop, then deletes the connection', async () => {
    setUp(ADMIN, { connections: [connection()] });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Actions for acme' }));
    await user.click(await findFloating('menuitem', 'Disconnect'));

    const confirm = await screen.findByRole('alertdialog', { name: 'Disconnect acme?' });
    expect(confirm).toHaveTextContent(
      '4 projects use this connection. Reports, triggers and checkouts stop for them.',
    );
    expect(confirm).toHaveTextContent('The App stays installed on GitHub: uninstall it there.');

    await user.click(within(confirm).getByRole('button', { name: 'Disconnect' }));
    await waitFor(() => expect(repository.deleteById).toHaveBeenCalledWith('c-1'));
  });

  it.each(['Cancel', 'Disconnect'])('keeps the account in the disconnect dialog while it closes (%s)', async answer => {
    setUp(ADMIN, { connections: [connection()] });
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for acme' }));
    await userEvent.click(await findFloating('menuitem', 'Disconnect'));
    const confirm = await screen.findByRole('alertdialog', { name: 'Disconnect acme?' });
    const text = confirm.textContent;

    await userEvent.click(within(confirm).getByRole('button', { name: answer }));
    await waitFor(() => expect(confirm).toHaveAttribute('data-state', 'closed'));

    expect(confirm.textContent).toBe(text);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });

  it('keeps the account in the replace token dialog while it closes', async () => {
    setUp(ADMIN, { connections: [connection({ provider: 'gitlab', state: 'disconnected' })] });
    await userEvent.click((await screen.findAllByRole('button', { name: 'Replace token' }))[0]);
    const dialog = await screen.findByRole('dialog');
    const text = dialog.textContent;

    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(text).toContain('acme');
    expect(dialog.textContent).toBe(text);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows the next step after a new connection, until the user dismisses it', async () => {
    setUp(ADMIN, { connections: [connection()], search: '?connected=c-1' });
    const user = userEvent.setup();

    const title = await screen.findByText('Connected to acme (12 repositories)');
    const card = title.closest('[role="status"]') as HTMLElement;
    expect(card).toHaveTextContent(
      'Next: link a repository to a project, in Project › Settings › Repository.',
    );

    await user.click(within(card).getByRole('button', { name: 'Dismiss' }));
    expect(navigate).toHaveBeenCalledWith('/acme/settings/integrations', { replace: true });
  });
});
