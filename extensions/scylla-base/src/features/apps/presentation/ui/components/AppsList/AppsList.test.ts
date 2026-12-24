import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { getQueryClient, navigateTo } from '@scylla/core-sdk';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { addRow, expectAddRow } from '@test/add-row.ts';
import { entersWith, sizeListSkeletons, skeletonCardHeights } from '@test/layout.ts';
import { installTestNavigator } from '@test/navigator.ts';
import {
  findFloating,
  focusSettled,
  openContextMenu,
  render,
  withQueryClient,
  withRegistry,
} from '@test/render.ts';
import AppsList from './AppsList.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const DAY = 24 * 60 * 60 * 1000;
const at = (days: number) => new Date(Date.now() + days * DAY).toISOString();

const app = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  workspaceId: 'ws-1',
  name: id,
  runner: false,
  connected: false,
  lastSeenAt: '',
  host: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  runningJobs: 0,
  disabledAt: '',
  ...overrides,
});

const token = (overrides: Record<string, unknown> = {}) => ({
  id: 't-1',
  name: 'deploy-script',
  hint: 'scya_...',
  createdBy: 'u-1',
  createdAt: at(-1),
  expiresAt: at(9.2),
  lastUsedAt: at(-0.1),
  revokedAt: '',
  limits: { preset: 'deploy', actions: [], projectIds: [] },
  ...overrides,
});

const identity = {
  id: 'ci-1',
  provider: 'github',
  issuer: '',
  repository: 'acme/api',
  gitRef: 'refs/heads/main',
  environment: '',
  limits: { preset: 'full', actions: [], projectIds: [] },
  createdAt: at(-2),
  lastUsedAt: '',
};

const ALL = [
  Permission.LIST_APPS_BY_WORKSPACE,
  Permission.READ_APP,
  Permission.CREATE_APP,
  Permission.DELETE_APP,
  Permission.LIST_WORKSPACE_MEMBERS,
];

let teardown: Array<() => void> = [];
let repository: Record<string, ReturnType<typeof vi.fn>>;
let access: Record<string, ReturnType<typeof vi.fn>>;

const setUp = (permissions: Permission[], apps: ReturnType<typeof app>[] = []) => {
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
  contextStore.setState({ workspace: { id: 'ws-1', name: 'acme', slug: 'acme' } });
  repository = {
    listApps: vi.fn().mockResolvedValue(apps),
    getApp: vi.fn((id: string) => Promise.resolve({ app: app(id), keys: [] })),
    listTokens: vi.fn().mockResolvedValue([]),
    listCiIdentities: vi.fn().mockResolvedValue([]),
    deleteApp: vi.fn().mockResolvedValue(undefined),
    disableApp: vi.fn().mockResolvedValue(app('x')),
  };
  access = { listAccess: vi.fn().mockResolvedValue([]) };
  const projects = {
    getByWorkspaceId: vi.fn().mockResolvedValue({
      items: [],
      pagination: { page: 1, pageSize: 100, total: 0 },
    }),
  };
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({
      apps: { appsRepository: repository },
      access: { accessRepository: access },
      project: { projectRepository: projects },
    }),
  ];
};

const rowOf = async (name: string) => {
  const cell = await screen.findByRole('button', { name });
  return within(cell.closest('tr') as HTMLElement);
};

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

describe('the "+" of the sidebar', () => {
  let navigator: ReturnType<typeof installTestNavigator>;

  beforeEach(() => {
    navigator = installTestNavigator({ pathname: '/acme/apps' });
  });

  afterEach(() => navigator.restore());

  it('opens the form of a new app, and opens it again on the open page', async () => {
    setUp(ALL, [app('ci')]);
    render(AppsList);
    await screen.findByRole('button', { name: 'ci' });

    for (let press = 0; press < 2; press++) {
      navigateTo('/acme/apps?add');
      expect(await screen.findByRole('dialog')).toBeInTheDocument();
      await focusSettled();
      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    }
  });

  it('opens nothing for a person who may not create an app', async () => {
    setUp([Permission.LIST_APPS_BY_WORKSPACE], [app('ci')]);
    render(AppsList);
    await screen.findByRole('button', { name: 'ci' });

    navigateTo('/acme/apps?add');

    await waitFor(() =>
      expect(navigator.navigate).toHaveBeenLastCalledWith('/acme/apps', { replace: true }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('AppsList', () => {
  it('lists the apps that run no job', async () => {
    setUp([Permission.LIST_APPS_BY_WORKSPACE], [app('ci')]);
    render(AppsList);

    expect(await screen.findByRole('button', { name: 'ci' })).toBeInTheDocument();
    expect(repository.listApps).toHaveBeenCalledWith('ws-1', false);
  });

  it('gives each row the height of a list row', async () => {
    setUp([Permission.LIST_APPS_BY_WORKSPACE], [app('ci')]);
    render(AppsList);

    expect((await screen.findByRole('button', { name: 'ci' })).closest('tr')).toHaveClass('h-14');
  });

  it('keeps the button of a long name inside the frame, with the whole name in the tooltip', async () => {
    const name = 'deploy-bot-of-the-continuous-integration-platform-team-europe';
    setUp([Permission.LIST_APPS_BY_WORKSPACE], [app(name)]);
    render(AppsList);

    // Else the column takes the width of the name, and the actions go out of the frame.
    const button = await screen.findByRole('button', { name });
    expect(button).toHaveClass('min-w-0', 'truncate');
    expect(button).toHaveAttribute('data-hint', name);
    expect(button.closest('td')).toHaveClass('max-w-0', 'min-w-44');
    // The width of the frame, not of the window, narrows and hides the columns.
    expect(button.closest('[data-slot="table-frame"]')).toHaveClass('@container');
  });

  it('grows with its list, so the last row scrolls above a floating button at the bottom right', async () => {
    setUp([Permission.LIST_APPS_BY_WORKSPACE], [app('ci')]);
    render(AppsList);

    await screen.findByRole('button', { name: 'ci' });

    const page = document.querySelector('[data-tour="apps"]');
    expect(page).toHaveClass('min-h-full', 'shrink-0', 'pb-20');
    expect(page).not.toHaveClass('h-full');
  });

  it('shows on each line the credential that needs attention, the access and the last use', async () => {
    setUp(ALL, [app('release-bot')]);
    repository.listTokens.mockResolvedValue([token()]);
    repository.listCiIdentities.mockResolvedValue([identity]);
    access.listAccess.mockResolvedValue([{ actorId: 'release-bot', role: 'member' }]);
    render(AppsList);

    const row = await rowOf('release-bot');
    const summary = await row.findByText('API token · Deploy · expires in 9 days');
    expect(summary.closest('span.flex')!.querySelector('svg')).toHaveClass('text-warning-strong');
    expect(row.getByText('+1')).toBeInTheDocument();
    expect(await row.findByText('Member of acme')).toBeInTheDocument();
    expect(row.getByText(/hr. ago/)).toBeInTheDocument();
  });

  it('marks an expired token and a disabled app', async () => {
    setUp(ALL, [app('old-ci', { disabledAt: at(-1) })]);
    repository.listTokens.mockResolvedValue([token({ expiresAt: at(-3) })]);
    render(AppsList);

    const row = await rowOf('old-ci');
    expect(row.getByText('Disabled')).toBeInTheDocument();
    const summary = await row.findByText(/API token · expired on/);
    expect(summary.closest('span.flex')!.querySelector('svg')).toHaveClass('text-destructive');
  });

  it('shows a CI identity with its repository and its branch', async () => {
    setUp(ALL, [app('github-actions')]);
    repository.listCiIdentities.mockResolvedValue([identity]);
    render(AppsList);

    const row = await rowOf('github-actions');
    expect(await row.findByText('CI identity · acme/api on main')).toBeInTheDocument();
    expect(row.getByText('Never')).toBeInTheDocument();
  });

  it('says so for an app with no credential and no role', async () => {
    setUp(ALL, [app('new-one')]);
    render(AppsList);

    const row = await rowOf('new-one');
    expect(await row.findByText('No credential')).toBeInTheDocument();
    expect(await row.findByText('No role')).toBeInTheDocument();
  });

  it('shows no error for an app that the user may not read', async () => {
    setUp(ALL, [app('secret')]);
    repository.getApp.mockRejectedValue(new ScyllaError('no', { code: 'PERMISSION_DENIED' }));
    render(AppsList);

    const row = await rowOf('secret');
    await waitFor(() => expect(row.getAllByText('–').length).toBe(2));
    expect(screen.queryByText('No credential')).not.toBeInTheDocument();
  });

  it('keeps the list when a refresh fails', async () => {
    setUp([Permission.LIST_APPS_BY_WORKSPACE], [app('ci')]);
    render(AppsList);
    await screen.findByRole('button', { name: 'ci' });
    repository.listApps.mockRejectedValue(new ScyllaError('down', { code: 'INTERNAL' }));

    await getQueryClient().refetchQueries();

    expect(repository.listApps).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ci' })).toBeInTheDocument();
  });

  it('hides the access column without the right to read the members', async () => {
    setUp([Permission.LIST_APPS_BY_WORKSPACE, Permission.READ_APP], [app('ci')]);
    render(AppsList);

    await screen.findByRole('button', { name: 'ci' });
    expect(screen.queryByRole('columnheader', { name: 'Access' })).not.toBeInTheDocument();
    expect(access.listAccess).not.toHaveBeenCalled();
  });

  it('gives each row the menu of the lists, with its destructive items at the end', async () => {
    setUp(ALL, [app('ci')]);
    render(AppsList);

    const menu = await screen.findByRole('button', { name: 'Actions for ci' });
    expect(menu).toHaveAttribute('data-part', 'row-actions-menu');
    await userEvent.click(menu);
    await findFloating('menuitem', 'Delete');
    const items = screen.getAllByRole('menuitem', { hidden: true });
    expect(
      items.map(item => [item.textContent?.trim(), item.getAttribute('data-variant')]),
    ).toEqual([
      ['Open app', 'default'],
      ['Copy ID', 'default'],
      ['Disable', 'destructive'],
      ['Delete', 'destructive'],
    ]);
  });

  it.each([
    ['all rights', ALL, ['Open app', 'Copy ID', 'Disable', 'Delete']],
    ['no right to write', [Permission.LIST_APPS_BY_WORKSPACE], ['Open app', 'Copy ID']],
  ])('opens the menu of an app on a right click on its row, with %s', async (_, rights, items) => {
    setUp(rights, [app('ci')]);
    render(AppsList);
    const row = (await screen.findByRole('button', { name: 'ci' })).closest('tr')!;

    expect(await openContextMenu(row)).toEqual(items);
  });

  it('deletes an app from its menu after a confirmation', async () => {
    setUp(ALL, [app('ci')]);
    render(AppsList);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Actions for ci' }));
    await user.click(await findFloating('menuitem', 'Delete'));
    const confirm = await screen.findByRole('alertdialog');
    expect(within(confirm).getByText('Delete ci?')).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(repository.deleteApp).toHaveBeenCalledWith('ci'));
  });

  it.each([['Disable'], ['Delete']])(
    'keeps the name of the app in the confirmation of %s while it closes',
    async action => {
      setUp(ALL, [app('ci')]);
      render(AppsList);
      const user = userEvent.setup();
      await user.click(await screen.findByRole('button', { name: 'Actions for ci' }));
      await user.click(await findFloating('menuitem', action));
      const confirm = await screen.findByRole('alertdialog');

      await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));

      expect(confirm).toHaveTextContent(`${action} ci?`);
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    },
  );

  it('offers the first app to a user who may create one', async () => {
    setUp(ALL);
    render(AppsList);
    const user = userEvent.setup();

    expect(await screen.findByRole('heading', { name: 'Add your first app' })).toBeInTheDocument();
    const buttons = screen.getAllByRole('button', { name: /Add an app/ });
    await user.click(buttons[buttons.length - 1]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();

    expect(within(dialog).getByText('Name and roles')).toBeInTheDocument();
  });

  it('says who can create an app to a user who may not', async () => {
    setUp([Permission.LIST_APPS_BY_WORKSPACE]);
    render(AppsList);

    expect(await screen.findByRole('heading', { name: 'No app yet' })).toBeInTheDocument();
    expect(screen.getByText(/Admins of acme can create apps/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add an app/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('reads nothing without the right to list the apps', () => {
    setUp([]);
    render(AppsList);

    expect(repository.listApps).not.toHaveBeenCalled();
  });

  it('shows the rows of the list, not an empty list, until the apps arrive', () => {
    setUp([Permission.LIST_APPS_BY_WORKSPACE]);
    repository.listApps.mockReturnValue(new Promise(() => {}));
    render(AppsList);

    expect(document.querySelector('[data-slot="list-skeleton"]')).toHaveAttribute(
      'data-variant',
      'table',
    );
    expect(screen.queryByRole('heading', { name: 'No app yet' })).not.toBeInTheDocument();
  });
});

const onAPhone = () => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    // Only the width: a phone does not ask for less motion.
    matches: query.includes('max-width'),
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
};

describe('AppsList on a phone', () => {
  it.each([
    ['the cards', onAPhone],
    ['the table', () => {}],
  ])('fades in %s when they replace the skeleton', async (_, device) => {
    device();
    setUp(ALL);
    let arrive = (_apps: unknown[]) => {};
    repository.listApps.mockReturnValue(new Promise(resolve => (arrive = resolve)));
    render(AppsList);
    vi.mocked(Element.prototype.animate).mockClear();

    arrive([app('release-bot')]);

    expect(entersWith(await screen.findByRole('button', { name: 'release-bot' }))).toBe(true);
  });

  it('shows skeleton cards of the height, the gap and the corners of the real ones', () => {
    onAPhone();
    sizeListSkeletons(333);
    setUp([Permission.LIST_APPS_BY_WORKSPACE]);
    repository.listApps.mockReturnValue(new Promise(() => {}));
    render(AppsList);

    expect(skeletonCardHeights()).toEqual(Array(5).fill('114px'));
    const card = document.querySelector('[data-part="list-skeleton-card"]');
    expect(card).toHaveClass('rounded-xl');
    expect(card?.parentElement).toHaveClass('gap-3');
  });

  it('shows cards, not a table, with the same facts', async () => {
    onAPhone();
    setUp(ALL, [app('release-bot', { disabledAt: at(-1) })]);
    repository.listTokens.mockResolvedValue([token()]);
    access.listAccess.mockResolvedValue([{ actorId: 'release-bot', role: 'member' }]);
    render(AppsList);

    expect(await screen.findByRole('button', { name: 'release-bot' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(await screen.findByText('API token · Deploy · expires in 9 days')).toBeInTheDocument();
    expect(screen.getByText('Disabled')).toBeInTheDocument();
    const lastUse = await screen.findByText(/^Last used /);
    await waitFor(() =>
      expect(lastUse.parentElement).toHaveTextContent(/^Member of acme · Last used /),
    );
    expect(screen.getByRole('button', { name: 'Actions for release-bot' })).toBeInTheDocument();
  });

  /** The lines of the card under its name, and the bars that wait in them. */
  const linesOf = async (name: string) => {
    const card = (await screen.findByRole('button', { name })).closest('article')!;
    const [, ...lines] = card.children;
    return {
      lines,
      bars: () => card.querySelectorAll('[data-slot="skeleton"]').length,
    };
  };

  it('keeps the room of the credentials while their call waits', async () => {
    onAPhone();
    setUp(ALL, [app('release-bot')]);
    let arrive = (_tokens: unknown[]) => {};
    repository.listTokens.mockReturnValue(new Promise(resolve => (arrive = resolve)));
    render(AppsList);

    const { lines, bars } = await linesOf('release-bot');
    // The shape and the text of the credential, then the last use.
    expect(bars()).toBe(3);
    expect(lines).toHaveLength(2);
    for (const line of lines) expect(line).toHaveClass('min-h-4', 'text-xs');

    arrive([token()]);
    const credential = await screen.findByText('API token · Deploy · expires in 9 days');
    const lastUse = await screen.findByText(/^Last used /);

    expect(bars()).toBe(0);
    // The same two lines, with the same room: the text took the place of the bars.
    expect(lines[0]).toContainElement(credential);
    expect(lines[1]).toContainElement(lastUse);
    for (const line of lines) expect(line).toHaveClass('min-h-4', 'text-xs');
  });

  it('plays the enter motion of the credential and of the last use, not of the card', async () => {
    onAPhone();
    setUp(ALL, [app('release-bot')]);
    let arrive = (_tokens: unknown[]) => {};
    repository.listTokens.mockReturnValue(new Promise(resolve => (arrive = resolve)));
    render(AppsList);
    const { lines } = await linesOf('release-bot');
    vi.mocked(Element.prototype.animate).mockClear();

    arrive([token()]);
    await screen.findByText(/^Last used /);

    const animated = vi.mocked(Element.prototype.animate).mock.contexts as Element[];
    expect(new Set(animated.map(element => element.parentElement))).toEqual(new Set(lines));
  });

  it('keeps the two lines of the card when the credentials cannot be read', async () => {
    onAPhone();
    setUp([Permission.LIST_APPS_BY_WORKSPACE, Permission.READ_APP], [app('release-bot')]);
    repository.listTokens.mockRejectedValue(new ScyllaError('down', { code: 'INTERNAL' }));
    render(AppsList);

    const { lines, bars } = await linesOf('release-bot');
    expect(await screen.findByText('–')).toBeInTheDocument();
    expect(bars()).toBe(0);
    expect(lines).toHaveLength(2);
    for (const line of lines) expect(line).toHaveClass('min-h-4', 'text-xs');
  });

  it('keeps no line for the credentials without the right to read the app', async () => {
    onAPhone();
    setUp([Permission.LIST_APPS_BY_WORKSPACE, Permission.LIST_WORKSPACE_MEMBERS], [app('ci')]);
    access.listAccess.mockResolvedValue([{ actorId: 'ci', role: 'member' }]);
    render(AppsList);

    const { lines, bars } = await linesOf('ci');
    expect(await screen.findByText('Member of acme')).toBe(lines[0]);
    expect(lines).toHaveLength(1);
    expect(bars()).toBe(0);
    expect(repository.listTokens).not.toHaveBeenCalled();
  });

  it('says so when the app never did a call', async () => {
    onAPhone();
    setUp(ALL, [app('release-bot')]);
    repository.listTokens.mockResolvedValue([token({ lastUsedAt: '' })]);
    render(AppsList);

    expect(await screen.findByText('Never used')).toBeInTheDocument();
  });
});

describe('the end of the list', () => {
  it('opens the form of a new app', async () => {
    setUp(ALL, [app('deploy')]);
    render(AppsList);
    await expectAddRow('Add an app');

    await userEvent.click(addRow()!);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('is not there for a person who may not create an app', async () => {
    setUp([Permission.LIST_APPS_BY_WORKSPACE], [app('deploy')]);
    render(AppsList);

    expect(await screen.findByText('deploy')).toBeInTheDocument();
    expect(addRow()).toBeNull();
  });
});
