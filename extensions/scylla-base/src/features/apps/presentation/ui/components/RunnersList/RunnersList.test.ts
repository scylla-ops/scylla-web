import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { getQueryClient } from '@scylla/core-sdk';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { addRow, expectAddRow } from '@test/add-row.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { entersWith, sizeBoxes, sizeListSkeletons, skeletonCardHeights } from '@test/layout.ts';
import {
  findFloating,
  openContextMenu,
  render,
  withQueryClient,
  withRegistry, queryByHint } from '@test/render.ts';
import RunnersList from './RunnersList.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const host = (hostname: string) => ({
  version: '0.1.0',
  os: 'linux',
  arch: 'x86_64',
  hostname,
  cpuCount: 8,
  totalMemoryMb: 16384,
  capacity: 2,
  containerRuntime: 'docker',
});

const runner = (id: string, name: string, patch: Record<string, unknown> = {}) => ({
  id,
  workspaceId: 'ws-1',
  name,
  runner: true,
  connected: true,
  lastSeenAt: '2026-01-01T00:00:00.000Z',
  host: host(`${name}.acme.lan`),
  createdAt: '2026-01-01T00:00:00.000Z',
  runningJobs: 0,
  capacity: 2,
  disabledAt: '',
  compatibility: 'compatible',
  missingFeatures: [],
  labels: [],
  automaticLabels: [],
  ...patch,
});

const RUNNERS = [
  runner('a1', 'build-linux-01', { runningJobs: 2 }),
  runner('a2', 'win-dev-01', { host: host('DESKTOP-7Q2M1') }),
  runner('a3', 'mac-mini-office', { connected: false }),
  runner('a4', 'gpu-runner-01', { connected: false, lastSeenAt: '', host: null }),
  runner('a5', 'old-runner', { connected: false, disabledAt: '2026-10-02T00:00:00.000Z' }),
];

const day = (completed: number, failed: number) => ({
  day: '2026-01-01T00:00:00.000Z',
  outcomes: { completed, failed, cancelled: 0, orphaned: 0 },
});

let navigate: ReturnType<typeof installTestNavigator>['navigate'];
let teardown: Array<() => void> = [];
let apps: Record<string, ReturnType<typeof vi.fn>>;
/** The figures of the server, in place of those of `setUp`. */
let listRunnerStats: ReturnType<typeof vi.fn> | undefined;

const setUp = (permissions: Permission[], runners: unknown[] | 'pending' | Promise<unknown> = RUNNERS) => {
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
  apps = {
    listApps:
      runners === 'pending'
        ? vi.fn().mockReturnValue(new Promise(() => {}))
        : vi.fn().mockReturnValue(Promise.resolve(runners)),
    listRunnerStats:
      listRunnerStats ??
      vi.fn().mockResolvedValue([
      {
        runnerId: 'a1',
        outcomes: { completed: 9, failed: 1, cancelled: 0, orphaned: 0 },
        medianMs: 1000,
        p95Ms: 2000,
        days: [day(4, 1), day(5, 0)],
      },
    ]),
    disableApp: vi.fn().mockResolvedValue({ ...RUNNERS[2], disabledAt: '2026-11-04T00:00:00.000Z' }),
    getApp: vi.fn().mockResolvedValue({ app: RUNNERS[3], keys: [] }),
    createJoinCode: vi.fn().mockResolvedValue({
      code: 'JOIN-77',
      expiresAt: new Date(Date.now() + 900_000).toISOString(),
    }),
  };
  const runner = (actorId: string) => ({
    actorId,
    actorKind: 'app',
    displayName: actorId,
    handle: '',
    role: 'runner',
  });
  const access = {
    listAccess: vi.fn(({ kind, id }: { kind: string; id: string }) =>
      Promise.resolve(
        kind === 'workspace'
          ? [runner('a1'), runner('a3'), runner('a5')]
          : id === 'p-1' || id === 'p-2'
            ? [runner('a2')]
            : [runner('a4')],
      ),
    ),
  };
  const projects = {
    getByWorkspaceId: vi.fn().mockResolvedValue({
      items: [
        { id: 'p-1', name: 'web' },
        { id: 'p-2', name: 'api' },
        { id: 'p-3', name: 'ml-training' },
      ],
      pagination: { page: 1, pageSize: 100, total: 3 },
    }),
  };
  const cache = withQueryClient();
  const navigator = installTestNavigator({ pathname: '/acme/runners' });
  navigate = navigator.navigate;
  teardown = [
    cache.restore,
    navigator.restore,
    withRegistry({
      apps: { appsRepository: apps },
      access: { accessRepository: access },
      project: { projectRepository: projects },
    }),
  ];
  render(RunnersList);
};

const ALL = [
  Permission.READ_APP_STATS,
  Permission.LIST_APPS_BY_WORKSPACE,
  Permission.CREATE_APP,
  Permission.READ_APP,
  Permission.DELETE_APP,
  Permission.LIST_WORKSPACE_MEMBERS,
];

beforeEach(() => {
  vi.clearAllMocks();
  listRunnerStats = undefined;
});
afterEach(() => {
  // Unmounted first: a tooltip and the skeleton still read the ResizeObserver stub of the setup.
  cleanup();
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
  // `test/setup.ts` owns the stub of `ResizeObserver`: give it back.
  vi.unstubAllGlobals();
});

describe('RunnersList', () => {
  it('shows bars for the stat cards and the toolbar, then the rows of the table at their height, while the runners load', () => {
    setUp(ALL, 'pending');

    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    expect(skeleton).toHaveAttribute('data-variant', 'table');
    const rows = skeleton.querySelectorAll<HTMLElement>('[data-part="list-skeleton-row"]');
    expect(rows).toHaveLength(5);
    expect(rows[0]?.style.height).toBe('56px');
    // The stat cards and the five filters wait for the counts: the grid of the four cells, and
    // the filters, which wrap as the real ones.
    const stats = document.querySelector('[data-part="runner-stats-skeleton"]');
    expect(stats).toHaveClass('grid-cols-2', 'lg:grid-cols-4');
    expect(stats?.children).toHaveLength(4);
    const filters = document.querySelector('[data-part="runner-filters-skeleton"]');
    // The track of the real control: 2 px around the segments of 28 px.
    expect(filters).toHaveClass('flex-wrap', 'p-0.5');
    expect(filters?.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(5);
    // The bar of the search field comes first, at the height of the field: 44 px on a phone.
    const search = document.querySelector('[data-part="runner-search-skeleton"]')!;
    expect(search.compareDocumentPosition(filters!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(search).toHaveClass('h-11', 'md:h-8', 'md:w-72');
  });

  it('keeps the list when one of its polls fails', async () => {
    setUp(ALL);
    await screen.findByText('build-linux-01');
    apps.listApps.mockRejectedValue(new Error('down'));

    await getQueryClient().refetchQueries();

    expect(apps.listApps).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('build-linux-01')).toBeInTheDocument();
  });

  it('reads the figures again with the runners on one "Try again"', async () => {
    const user = userEvent.setup();
    listRunnerStats = vi.fn().mockRejectedValue(new Error('down'));
    setUp(ALL, Promise.reject(new Error('down')));
    const retry = await screen.findByRole('button', { name: 'Try again' });
    await waitFor(() => expect(listRunnerStats).toHaveBeenCalledOnce());
    apps.listApps.mockResolvedValue(RUNNERS);
    listRunnerStats.mockResolvedValue([]);

    await user.click(retry);

    expect(await screen.findByText('build-linux-01')).toBeInTheDocument();
    expect(apps.listApps).toHaveBeenCalledTimes(2);
    expect(listRunnerStats).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(queryByHint("We couldn't load the figures")).not.toBeInTheDocument());
  });

  it('keeps the list when only the figures fail', async () => {
    listRunnerStats = vi.fn().mockRejectedValue(new Error('down'));
    setUp(ALL);

    expect(await screen.findByText('build-linux-01')).toBeInTheDocument();
    await waitFor(() => expect(queryByHint("We couldn't load the figures")).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  it('gives each row the height of a list row', async () => {
    setUp(ALL);

    const row = (await screen.findByText('build-linux-01')).closest('tr') as HTMLElement;
    expect(row).toHaveClass('h-14');
    // The state and its caption have no gap: 20 px and 16 px.
    const status = within(row).getByText('Connected').parentElement;
    expect(status).toHaveClass('flex-col');
    expect(status?.className).not.toMatch(/\bgap-/);
  });

  it('puts the search field first in the toolbar, with "/" to reach it from the page', async () => {
    setUp(ALL);
    const user = userEvent.setup();
    await screen.findByText('build-linux-01');
    const search = screen.getByRole('searchbox', { name: 'Search by name or host' });
    const filter = screen.getByRole('group', { name: 'Show the runners' });

    expect(search.compareDocumentPosition(filter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(search).toHaveAttribute('aria-keyshortcuts', '/');
    await user.keyboard('/');
    expect(search).toHaveFocus();
  });

  it.each([
    [639, 'cards'],
    [640, 'a table'],
  ])('shows, in a box of %d px, %s: the width of the window does not count', async (width, form) => {
    sizeBoxes(width);
    setUp(ALL);

    expect(await screen.findByText('build-linux-01')).toBeInTheDocument();
    expect(screen.queryAllByRole('table')).toHaveLength(form === 'cards' ? 0 : 1);
  });

  it('sums up the runners, and shows the state, the projects and the jobs of each one', async () => {
    setUp(ALL);

    expect(await screen.findByText('build-linux-01')).toBeInTheDocument();
    expect(screen.getByText('2 of 5')).toBeInTheDocument();
    expect(screen.getByText('2 jobs')).toBeInTheDocument();
    expect(screen.getByText('1 offline · 1 never connected')).toBeInTheDocument();
    expect(await screen.findByText('90% passed')).toBeInTheDocument();

    const row = (name: string) => screen.getByText(name).closest('tr') as HTMLElement;
    expect(within(row('build-linux-01')).getByText('Running 2 jobs')).toBeInTheDocument();
    expect(
      within(row('build-linux-01')).getByRole('img', { name: '10 jobs in 30 days' }),
    ).toBeInTheDocument();
    expect(within(row('mac-mini-office')).getByText('Offline')).toBeInTheDocument();
    expect(within(row('gpu-runner-01')).getByText('Never said hello')).toBeInTheDocument();
    expect(within(row('old-runner')).getByText('Disabled')).toBeInTheDocument();
    await waitFor(() =>
      expect(within(row('win-dev-01')).getByText('api, web')).toBeInTheDocument(),
    );
    expect(within(row('build-linux-01')).getByText('All projects')).toBeInTheDocument();
    expect(within(row('gpu-runner-01')).getByText('ml-training')).toBeInTheDocument();
  });

  it('keeps the button of a long name inside the frame, with the whole name in the tooltip', async () => {
    const name = 'build-linux-of-the-continuous-integration-platform-team-europe';
    setUp(ALL, [runner('a1', name)]);

    // Else the column takes the width of the name, and the actions go out of the frame.
    const text = await screen.findByText(name);
    expect(text).toHaveClass('truncate');
    expect(text).toHaveAttribute('data-hint', name);
    expect(text.closest('button')).toHaveClass('max-w-full');
    expect(text.closest('td')).toHaveClass('max-w-0', 'min-w-44');
    // The width of the frame, not of the window, narrows and hides the columns.
    expect(text.closest('[data-slot="table-frame"]')).toHaveClass('@container');
  });

  it('shows the labels of each runner, the labels of an admin first', async () => {
    setUp(ALL, [
      runner('a1', 'prod-01', { labels: ['deploy'], automaticLabels: ['linux', 'x64'] }),
      runner('a2', 'plain-01'),
    ]);

    const row = (name: string) => screen.getByText(name).closest('tr') as HTMLElement;
    await screen.findByText('prod-01');
    const labels = within(row('prod-01')).getByRole('list', { name: 'Labels' });
    expect(within(labels).getAllByRole('listitem').map(item => item.textContent?.trim())).toEqual([
      'deploy',
      'linux',
      'x64',
    ]);
    expect(within(row('plain-01')).queryByRole('list', { name: 'Labels' })).not.toBeInTheDocument();
  });

  it('marks an outdated runner and an incompatible runner', async () => {
    setUp(ALL, [
      runner('a1', 'build-old', { compatibility: 'outdated' }),
      runner('a2', 'build-older', { compatibility: 'unsupported' }),
      runner('a3', 'build-new'),
    ]);

    const row = async (name: string) =>
      (await screen.findByText(name)).closest('tr') as HTMLElement;
    expect(within(await row('build-old')).getByText('Update needed')).toBeInTheDocument();
    expect(within(await row('build-older')).getByText('Incompatible')).toBeInTheDocument();
    expect(within(await row('build-new')).queryByText('Update needed')).not.toBeInTheDocument();
  });

  it('grows with its list, so the last row scrolls above a floating button at the bottom right', async () => {
    setUp(ALL);

    await screen.findByText('build-linux-01');

    const page = document.querySelector('[data-tour="runners"]');
    expect(page).toHaveClass('min-h-full', 'shrink-0', 'pb-20');
    expect(page).not.toHaveClass('h-full');
  });

  it('filters the runners by state and finds them by host name', async () => {
    setUp(ALL);
    const user = userEvent.setup();
    await screen.findByText('build-linux-01');

    await user.click(screen.getByRole('radio', { name: /Offline/ }));
    expect(screen.getByText('mac-mini-office')).toBeInTheDocument();
    expect(screen.queryByText('build-linux-01')).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /All/ }));
    await user.type(screen.getByRole('searchbox', { name: 'Search by name or host' }), 'desktop');
    expect(screen.getByText('win-dev-01')).toBeInTheDocument();
    expect(screen.queryByText('mac-mini-office')).not.toBeInTheDocument();
  });

  it('keeps the table on a search with no match, then clears the filter and the search', async () => {
    setUp(ALL);
    const user = userEvent.setup();
    await screen.findByText('build-linux-01');

    await user.click(screen.getByRole('radio', { name: /Offline/ }));
    await user.type(screen.getByRole('searchbox', { name: 'Search by name or host' }), 'nothing');

    const table = within(screen.getByRole('table'));
    expect(table.getAllByRole('columnheader').length).toBeGreaterThan(0);
    expect(table.getByRole('heading', { name: 'No runner matches' })).toBeInTheDocument();
    expect(table.getByText('Try another filter or another search.')).toBeInTheDocument();
    await user.click(table.getByRole('button', { name: 'Clear filters' }));

    expect(screen.getByText('build-linux-01')).toBeInTheDocument();
    const search = screen.getByRole('searchbox', { name: 'Search by name or host' });
    expect(search).toHaveValue('');
    expect(search).toHaveFocus();
    expect(screen.getByRole('radio', { name: /All/ })).toBeChecked();
  });

  it('shows the no-match state with one fade, in the width of the frame that scrolls the table', async () => {
    setUp(ALL);
    const user = userEvent.setup();
    await screen.findByText('build-linux-01');

    await user.type(screen.getByRole('searchbox', { name: 'Search by name or host' }), 'nothing');

    const heading = screen.getByRole('heading', { name: 'No runner matches' });
    const state = heading.closest<HTMLElement>('[data-slot="empty-state"]')!;
    // A `TableRow` fades in too: the row of the state is a plain row.
    expect(state.closest('tr')).not.toHaveAttribute('data-slot', 'table-row');
    // jsdom has no layout. The frame is the container, and the state has its width and sticks
    // to its left edge: a frame narrower than the table does not cut the state.
    expect(screen.getByRole('table').closest('[data-slot="table-frame"]')).toHaveClass('@container');
    expect(state.parentElement).toHaveClass('sticky', 'left-0', 'w-[100cqw]');
  });

  it('counts the runners of each state in the filter, a running runner as online', async () => {
    setUp(ALL);
    await screen.findByText('build-linux-01');

    const filter = screen.getByRole('group', { name: 'Show the runners' });

    expect(within(filter).getAllByRole('radio')).toHaveLength(5);
    expect(within(filter).getByRole('radio', { name: 'All 5' })).toBeChecked();
    expect(within(filter).getByRole('radio', { name: 'Online 2' })).toBeInTheDocument();
    expect(within(filter).getByRole('radio', { name: 'Offline 1' })).toBeInTheDocument();
    expect(within(filter).getByRole('radio', { name: 'Never connected 1' })).toBeInTheDocument();
    expect(within(filter).getByRole('radio', { name: 'Disabled 1' })).toBeInTheDocument();
  });

  it('disables a runner after a confirmation', async () => {
    setUp(ALL);
    const user = userEvent.setup();
    await screen.findByText('mac-mini-office');

    await user.click(screen.getByRole('button', { name: 'Actions for mac-mini-office' }));
    await user.click(await findFloating('menuitem', 'Disable'));
    const confirm = await screen.findByRole('alertdialog');
    expect(within(confirm).getByText('Disable mac-mini-office?')).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Disable' }));

    await waitFor(() => expect(apps.disableApp).toHaveBeenCalledWith('a3'));
  });

  it.each([['Disable'], ['Delete']])(
    'keeps the texts and the content of the confirmation of %s while it closes',
    async action => {
      setUp(ALL);
      const user = userEvent.setup();
      await user.click(await screen.findByRole('button', { name: 'Actions for mac-mini-office' }));
      await user.click(await findFloating('menuitem', action));
      const confirm = await screen.findByRole('alertdialog');
      const text = confirm.textContent;

      await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));

      expect(text).toContain(`${action} mac-mini-office?`);
      expect(confirm.textContent).toBe(text);
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    },
  );

  it('opens the install step of a runner that never connected, with "Finish setup"', async () => {
    setUp(ALL);
    const user = userEvent.setup();
    await screen.findByText('gpu-runner-01');

    await user.click(screen.getByRole('button', { name: 'Finish setup' }));

    expect(navigate).toHaveBeenCalledWith('/acme/runners/a4/connect', undefined);
    expect(apps.createJoinCode).not.toHaveBeenCalled();
  });

  it('gives "Finish setup" in the menu of a runner that never connected, and a new join code to the others', async () => {
    setUp(ALL);
    const user = userEvent.setup();
    await screen.findByText('gpu-runner-01');

    await user.click(screen.getByRole('button', { name: 'Actions for gpu-runner-01' }));
    expect(await findFloating('menuitem', 'Finish setup')).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'New join code', hidden: true })).toBeNull();
    await user.click(await findFloating('menuitem', 'Finish setup'));
    expect(navigate).toHaveBeenCalledWith('/acme/runners/a4/connect', undefined);
    // The menu blocks the pointer on the body until its exit animation ends.
    await waitFor(() => expect(screen.queryByRole('menu', { hidden: true })).toBeNull());

    await user.click(screen.getByRole('button', { name: 'Actions for build-linux-01' }));
    await user.click(await findFloating('menuitem', 'New join code'));
    expect(navigate).toHaveBeenCalledWith('/acme/runners/a1/connect', undefined);
  });

  it.each([
    ['all rights', ALL, ['Open runner', 'Copy ID', 'New join code', 'Disable', 'Delete']],
    ['no right to write', [Permission.LIST_APPS_BY_WORKSPACE], ['Open runner', 'Copy ID']],
  ])('opens the menu of a runner on a right click on its row, with %s', async (_, rights, items) => {
    setUp(rights);
    const row = (await screen.findByText('build-linux-01')).closest('tr')!;

    expect(await openContextMenu(row)).toEqual(items);
  });

  it('hides the projects and the actions that the user may not use', async () => {
    setUp([Permission.LIST_APPS_BY_WORKSPACE]);
    const user = userEvent.setup();
    await screen.findByText('gpu-runner-01');

    expect(screen.queryByText('Access')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Finish setup' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Actions for gpu-runner-01' }));
    const items = await screen.findAllByRole('menuitem', { hidden: true });
    expect(items.map(item => item.textContent?.trim())).toEqual(['Open runner', 'Copy ID']);
  });

  it('lists the runners with no stats for a reader of the apps who may not read the stats', async () => {
    setUp([Permission.LIST_APPS_BY_WORKSPACE]);

    expect(await screen.findByText('build-linux-01')).toBeInTheDocument();
    expect(apps.listRunnerStats).not.toHaveBeenCalled();
  });

  it('opens the page of a new runner from the header and from the empty list', async () => {
    setUp(ALL, []);
    const user = userEvent.setup();

    expect(await screen.findByText('Run your first runner')).toBeInTheDocument();
    const adds = screen.getAllByRole('button', { name: /Add a runner/ });
    expect(adds).toHaveLength(2);
    for (const add of adds) await user.click(add);

    expect(navigate).toHaveBeenCalledTimes(2);
    expect(navigate).toHaveBeenNthCalledWith(1, '/acme/runners/new', undefined);
    expect(navigate).toHaveBeenNthCalledWith(2, '/acme/runners/new', undefined);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('tells a member with no right to add one to ask an admin', async () => {
    setUp([Permission.LIST_APPS_BY_WORKSPACE], []);

    expect(await screen.findByText('No runner yet')).toBeInTheDocument();
    expect(
      screen.getByText('Runners run your pipeline jobs. Ask an admin to add one.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Run your first runner')).not.toBeInTheDocument();
  });
});

const onAPhone = () => sizeBoxes(343);

describe('the dash of a runner with no figures', () => {
  const states: [string, () => Promise<unknown>, string | null][] = [
    ['says nothing while the figures load', () => new Promise(() => {}), null],
    [
      'says that the figures did not load',
      () => Promise.reject(new Error('raw text')),
      "We couldn't load the figures",
    ],
    ['says "No job" when the figures loaded', () => Promise.resolve([]), 'No job'],
  ];
  const dash = async () => {
    const name = await screen.findByText('win-dev-01');
    const item = name.closest<HTMLElement>('tr, article')!;
    // The last one: a runner with no label has a dash too.
    const mark = within(item).getAllByText('–').at(-1)!;
    return mark.closest<HTMLElement>('[data-hint]') ?? mark;
  };
  const inTable = () => {};

  it.each(states.flatMap(state => [inTable, onAPhone].map(device => [...state, device] as const)))(
    '%s',
    async (_name, answer, reason, device) => {
      device();
      listRunnerStats = vi.fn(answer);
      setUp(ALL);

      expect(await dash()).toBeInTheDocument();
      if (reason === null) {
        expect(queryByHint('No job')).not.toBeInTheDocument();
      } else {
        await waitFor(async () => expect(await dash()).toHaveAttribute('data-hint', reason));
        expect(await dash()).toHaveTextContent(reason);
      }
    },
  );
});

describe('RunnersList in a narrow box', () => {
  it.each([
    ['the cards', onAPhone],
    ['the table', () => {}],
  ])('fades in %s when they replace the skeleton', async (_, device) => {
    device();
    let arrive = (_runners: unknown[]) => {};
    setUp(ALL, new Promise(resolve => (arrive = resolve)));
    vi.mocked(Element.prototype.animate).mockClear();

    arrive(RUNNERS);

    expect(entersWith(await screen.findByText('build-linux-01'))).toBe(true);
  });

  it('shows skeleton cards of the height, the gap and the corners of the real ones', () => {
    onAPhone();
    sizeListSkeletons(333);
    setUp(ALL, 'pending');

    expect(skeletonCardHeights()).toEqual(Array(5).fill('146px'));
    const card = document.querySelector('[data-part="list-skeleton-card"]');
    expect(card).toHaveClass('rounded-xl');
    expect(card?.parentElement).toHaveClass('gap-3');
  });

  it('shows a line of numbers and cards, not the stat cards and a table', async () => {
    onAPhone();
    setUp(ALL);

    expect(await screen.findByRole('button', { name: 'build-linux-01' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('2 of 5 online · 2 jobs running')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Never/ })).toHaveTextContent('Never');
    expect(screen.queryByRole('radio', { name: /Never connected/ })).not.toBeInTheDocument();
  });

  const menuOf = async (name: string) => {
    await userEvent.click(await screen.findByRole('button', { name: `Actions for ${name}` }));
    const items = await screen.findAllByRole('menuitem', { hidden: true });
    return items.map(item => [item.textContent?.trim(), item.getAttribute('data-variant')]);
  };

  it.each([
    ['build-linux-01', ['New join code', 'default'], ['Disable', 'destructive']],
    ['gpu-runner-01', ['Finish setup', 'default'], ['Disable', 'destructive']],
  ])('gives the card of %s the menu of its row, Delete last', async (name, connect, disable) => {
    onAPhone();
    setUp(ALL);

    expect(await menuOf(name)).toEqual([
      ['Open runner', 'default'],
      ['Copy ID', 'default'],
      connect,
      disable,
      ['Delete', 'destructive'],
    ]);
  });

  it('offers Enable, and no join code, in the card of a disabled runner', async () => {
    onAPhone();
    setUp(ALL);

    expect(await menuOf('old-runner')).toEqual([
      ['Open runner', 'default'],
      ['Copy ID', 'default'],
      ['Enable', 'default'],
      ['Delete', 'destructive'],
    ]);
  });

  it.each([
    ['no right on the apps', [], []],
    ['the right to create', [Permission.CREATE_APP], ['New join code']],
    ['the right to delete', [Permission.DELETE_APP], ['Disable', 'Delete']],
  ])('gives a card only the items that the person may use: %s', async (_, more, items) => {
    onAPhone();
    setUp([Permission.LIST_APPS_BY_WORKSPACE, ...more]);

    const labels = (await menuOf('build-linux-01')).map(([label]) => label);
    expect(labels).toEqual(['Open runner', 'Copy ID', ...items]);
  });

  it.each([
    ['all rights', ALL, ['Open runner', 'Copy ID', 'New join code', 'Disable', 'Delete']],
    ['no right to write', [Permission.LIST_APPS_BY_WORKSPACE], ['Open runner', 'Copy ID']],
  ])('opens the menu of a runner on a right click on its card, with %s', async (_, rights, items) => {
    onAPhone();
    setUp(rights);
    const card = (await screen.findByRole('button', { name: 'build-linux-01' })).closest('article')!;

    expect(await openContextMenu(card)).toEqual(items);
    expect(card).toHaveAttribute('data-context-menu', 'open');
  });

  it('disables a runner from its card after a confirmation', async () => {
    onAPhone();
    setUp(ALL);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Actions for mac-mini-office' }));
    await user.click(await findFloating('menuitem', 'Disable'));
    const confirm = await screen.findByRole('alertdialog');
    expect(within(confirm).getByText('Disable mac-mini-office?')).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Disable' }));

    await waitFor(() => expect(apps.disableApp).toHaveBeenCalledWith('a3'));
  });

  it.each([
    ['outdated', 'Update needed'],
    ['unsupported', 'Incompatible'],
  ])('leaves the top line to the name and the menu: the status and the mark of an %s runner are under it', async (compatibility, mark) => {
    onAPhone();
    setUp(ALL, [runner('a1', 'build-old', { compatibility })]);

    const name = await screen.findByRole('button', { name: 'build-old' });
    const line = name.parentElement as HTMLElement;
    const menu = within(line).getByRole('button', { name: 'Actions for build-old' });
    expect(within(line).getAllByRole('button').at(-1)).toBe(menu);
    // With the status in the line, a name of 14 characters is cut at 375 px.
    expect(within(line).getAllByRole('button')).toHaveLength(2);
    expect(within(line).queryByText('Online')).not.toBeInTheDocument();
    expect(within(line).queryByText(mark)).not.toBeInTheDocument();
    const state = screen.getByText(mark).parentElement as HTMLElement;
    expect(within(state).getByText('Online')).toBeInTheDocument();
    expect(state).toHaveClass('flex-wrap');
  });

  it('shows no mark on the card of a runner that is up to date', async () => {
    onAPhone();
    setUp(ALL, [runner('a1', 'build-new')]);

    expect(await screen.findByRole('button', { name: 'build-new' })).toBeInTheDocument();
    expect(screen.queryByText('Update needed')).not.toBeInTheDocument();
    expect(screen.queryByText('Incompatible')).not.toBeInTheDocument();
  });

  it('shows the shared state under the cards on a search with no match', async () => {
    onAPhone();
    setUp(ALL);
    const user = userEvent.setup();
    await screen.findByRole('button', { name: 'build-linux-01' });

    await user.type(screen.getByRole('searchbox', { name: 'Search by name or host' }), 'nothing');

    expect(screen.getByRole('heading', { name: 'No runner matches' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByRole('button', { name: 'build-linux-01' })).toBeInTheDocument();
  });

  it('offers the disabled filter only when a runner is disabled', async () => {
    onAPhone();
    setUp(ALL, RUNNERS.slice(0, 4));

    await screen.findByRole('button', { name: 'build-linux-01' });
    expect(screen.queryByRole('radio', { name: /Disabled/ })).not.toBeInTheDocument();
  });

  it('keeps the disabled filter when a runner is disabled', async () => {
    onAPhone();
    setUp(ALL);

    await screen.findByRole('button', { name: 'build-linux-01' });
    expect(screen.getByRole('radio', { name: /Disabled/ })).toBeInTheDocument();
  });
});

describe('the end of the list', () => {
  it('opens the page of a new runner, and goes away in a search or a filter', async () => {
    setUp(ALL);
    await expectAddRow('Add a runner');

    await userEvent.type(screen.getByRole('searchbox'), 'build');
    await expectAddRow(null);
    await userEvent.clear(screen.getByRole('searchbox'));
    await expectAddRow('Add a runner');
    await userEvent.click(screen.getByRole('radio', { name: /^Online/ }));
    await expectAddRow(null);
    await userEvent.click(screen.getByRole('radio', { name: /^All/ }));
    await expectAddRow('Add a runner');

    await userEvent.click(addRow()!);
    expect(navigate).toHaveBeenCalledWith('/acme/runners/new', undefined);
  });

  it('is not there for a person who may not add a runner', async () => {
    setUp([Permission.LIST_APPS_BY_WORKSPACE]);

    expect(await screen.findByText('build-linux-01')).toBeInTheDocument();
    expect(addRow()).toBeNull();
  });
});
