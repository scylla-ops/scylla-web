import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { toast } from 'svelte-sonner';
import { getQueryClient } from '@scylla/core-sdk';
import { keepFocusInPage } from '@scylla/ui';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import {
  findFloating,
  findTooltip,
  focusSettled,
  render,
  withQueryClient,
  withRegistry,
} from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { entersWith, leaves } from '@test/layout.ts';
import { installTestNavigator } from '@test/navigator.ts';
import RunnerDetails from './RunnerDetails.page.svelte';

vi.mock('svelte-sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

const host = {
  version: '0.7.0',
  os: 'linux',
  arch: 'x86_64',
  hostname: 'build-linux-01.acme.lan',
  cpuCount: 8,
  totalMemoryMb: 16384,
  capacity: 2,
  containerRuntime: 'docker',
  protocol: 2,
  build: '0123abcdef',
  features: ['checkout'],
  program: '',
  programVersion: '',
  suggestedLabels: [] as string[],
};

const runner = (patch: Record<string, unknown> = {}) => ({
  id: '01JBX7AAAAAAAAAAAAAAAAK2M',
  workspaceId: 'ws-1',
  name: 'build-linux-01',
  runner: true,
  connected: true,
  lastSeenAt: '2026-11-04T14:03:00.000Z',
  host,
  createdBy: 'u-admin',
  createdAt: '2026-10-12T00:00:00.000Z',
  runningJobs: 2,
  capacity: 2,
  disabledAt: '',
  compatibility: 'compatible',
  missingFeatures: [],
  labels: [],
  automaticLabels: [],
  ...patch,
});

const key = (id: string, label: string, revokedAt = '') => ({
  id,
  label,
  createdAt: '2026-11-04T00:00:00.000Z',
  revokedAt,
  lastUsedAt: '',
});

const outcomes = (completed: number, failed: number) => ({
  completed,
  failed,
  cancelled: 0,
  orphaned: 0,
});

const ALL = [
  Permission.READ_APP_STATS,
  Permission.READ_APP,
  Permission.CREATE_APP,
  Permission.DELETE_APP,
  Permission.CREATE_JOIN_CODE,
  Permission.RENAME_APP_KEY,
  Permission.REVOKE_APP_KEY,
  Permission.LIST_WORKSPACE_MEMBERS,
  Permission.MANAGE_WORKSPACE_GRANTS,
  Permission.MANAGE_PROJECT_GRANTS,
  Permission.LIST_JOBS_BY_WORKSPACE,
];

let teardown: Array<() => void> = [];
let apps: Record<string, ReturnType<typeof vi.fn>>;
let access: { listAccess: ReturnType<typeof vi.fn> };
let navigate: ReturnType<typeof vi.fn>;
/** Changes the fake answers before the page asks for them. */
let beforeRender = () => {};

const DEFAULT_KEYS = [
  key('k-active-01JBX9QF7T', 'build-linux-01.acme.lan'),
  key('k-old', 'build-old-01', '2026-11-04T00:00:00.000Z'),
];

const setUp = (
  details = runner(),
  permissions = ALL,
  keys = DEFAULT_KEYS,
  granted = true,
  search = '',
  serverVersion = '0.7.0',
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
  contextStore.setState({ workspace: { id: 'ws-1', name: 'acme', slug: 'acme' } });
  apps = {
    getServerInfo: vi
      .fn()
      .mockResolvedValue({
        version: serverVersion,
        runnerImage: 'ghcr.io/scylla-ops/scylla-runner:0.7.0',
        runnerProtocol: { min: 0, current: 2 },
      }),
    getApp: vi.fn().mockResolvedValue({
      app: details,
      keys,
    }),
    getRunnerStats: vi.fn().mockResolvedValue({
      runnerId: details.id,
      outcomes: outcomes(396, 16),
      medianMs: 192_000,
      p95Ms: 520_000,
      days: [
        { day: '2026-11-03T00:00:00.000Z', outcomes: outcomes(10, 1) },
        { day: '2026-11-04T00:00:00.000Z', outcomes: outcomes(12, 0) },
      ],
    }),
    listJobPage: vi.fn().mockResolvedValue({
      jobs: [
        {
          id: 'job-000001',
          pipelineId: 'pl-1',
          projectId: 'p-api',
          status: 'running',
          createdAt: '2026-11-04T14:00:00.000Z',
        },
      ],
      more: false,
    }),
    createJoinCode: vi.fn().mockResolvedValue({
      code: 'JOIN-99',
      expiresAt: new Date(Date.now() + 900_000).toISOString(),
    }),
    enableApp: vi.fn().mockResolvedValue({ ...details, disabledAt: '' }),
    disableApp: vi.fn().mockResolvedValue({ ...details, disabledAt: '2026-11-04T00:00:00.000Z' }),
    changeRunner: vi.fn().mockResolvedValue(undefined),
    setLabels: vi.fn().mockResolvedValue(details),
    setCapacity: vi.fn().mockResolvedValue(details),
    setIcon: vi.fn().mockResolvedValue(details),
    renameKey: vi.fn().mockResolvedValue(key('k-active-01JBX9QF7T', 'gpu-box')),
    revokeKey: vi.fn().mockResolvedValue(undefined),
    deleteApp: vi.fn().mockResolvedValue(undefined),
  };
  access = {
    listAccess: vi.fn(({ kind }: { kind: string }) =>
      Promise.resolve(
        kind === 'workspace' && granted
          ? [{ actorId: details.id, actorKind: 'app', displayName: '', handle: '', role: 'runner' }]
          : [],
      ),
    ),
  };
  const projects = {
    getByWorkspaceId: vi.fn().mockResolvedValue({
      items: [
        { id: 'p-api', name: 'api' },
        { id: 'p-web', name: 'web' },
      ],
      pagination: { page: 1, pageSize: 100, total: 2 },
    }),
  };
  const cache = withQueryClient();
  const navigator = installTestNavigator({ pathname: '/acme/runners/a1', search });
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
  beforeRender();
  return render(RunnerDetails, { appId: details.id });
};

/** Today is 4 Nov 2026 for the stats: only `Date` is fake, the timers are real. */
const onNovember4 = () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-04T15:00:00Z'));
};

/** The value of a row of the machine card. */
const machineValue = (label: string) =>
  screen.getByText(label, { selector: 'dt' }).nextElementSibling as HTMLElement;

const periodsAsked = () => apps.getRunnerStats.mock.calls.map(([, period]) => period);

/** The search of a page that opens on a tab. */
const MACHINE = '?tab=machine';
const SETTINGS = '?tab=settings';
const ACTIVITY = '?tab=activity';

/** Opens the "…" menu of the header. */
const openMenu = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(await screen.findByRole('button', { name: 'Actions of build-linux-01' }));

const tabNames = () => screen.getAllByRole('tab').map(tab => tab.textContent?.trim());

/** The items of the open menu, which is in a floating layer. */
const menuItems = () =>
  screen.getAllByRole('menuitem', { hidden: true }).map(item => item.textContent?.trim());

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  teardown.forEach(restore => restore());
  beforeRender = () => {};
  localStorage.removeItem('userId');
  permissionsStore.setState({ permissions: null });
  vi.useRealTimers();
});

describe('RunnerDetails', () => {
  it('keeps the page and its open tab when a refresh fails', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, SETTINGS);
    const title = await screen.findByRole('heading', { name: 'build-linux-01' });
    apps.getApp.mockRejectedValue(new Error('raw text'));

    await getQueryClient().refetchQueries();

    expect(apps.getApp).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'build-linux-01' })).toBe(title);
    expect(screen.getByRole('tab', { name: 'Settings' })).toHaveAttribute('aria-selected', 'true');
  });

  it('opens on the overview: the state now, the figures, the jobs, the machine and the access', async () => {
    onNovember4();
    setUp();

    expect(await screen.findByRole('heading', { name: 'build-linux-01' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
    expect(tabNames()).toEqual(['Overview', 'Jobs', 'Activity', 'Settings', 'Machine']);
    expect(screen.getByText('Running 2 jobs')).toBeInTheDocument();
    expect(screen.getByText('2 of 2 slots busy')).toBeInTheDocument();
    expect(await screen.findByText('412')).toBeInTheDocument();
    expect(screen.getByText('96%')).toBeInTheDocument();
    expect(screen.getByText('396 of 412 completed')).toBeInTheDocument();
    expect(screen.getByText('3 min 12 s')).toBeInTheDocument();
    expect(screen.getByText('8 min 40 s')).toBeInTheDocument();
    expect(
      await screen.findByRole('img', { name: '23 jobs in the last 14 days, by day' }),
    ).toBeInTheDocument();
    expect(screen.getByText('build-linux-01.acme.lan', { selector: 'dd' })).toBeInTheDocument();
    expect(screen.getByText('16 GB')).toBeInTheDocument();
    expect(await screen.findByText('All projects of acme')).toBeInTheDocument();
    expect((await screen.findAllByText('api')).length).toBeGreaterThan(0);
    expect(apps.listJobPage).toHaveBeenCalledWith('ws-1', '01JBX7AAAAAAAAAAAAAAAAK2M', {
      limit: 5,
    });
  });

  it('keeps the open tab in the URL, and opens the jobs from the overview', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('tab', { name: 'Jobs' }));
    expect(navigate).toHaveBeenLastCalledWith('/acme/runners/a1?tab=jobs', { replace: true });
    expect(screen.getByRole('tab', { name: 'Jobs' })).toHaveAttribute('aria-selected', 'true');

    await user.click(screen.getByRole('tab', { name: 'Overview' }));
    expect(navigate).toHaveBeenLastCalledWith('/acme/runners/a1', { replace: true });

    await user.click(await screen.findByRole('button', { name: 'All jobs' }));
    expect(navigate).toHaveBeenLastCalledWith('/acme/runners/a1?tab=jobs', { replace: true });
  });

  it('opens the overview for a tab that the user may not see', async () => {
    setUp(runner(), [Permission.READ_APP], DEFAULT_KEYS, true, ACTIVITY);

    expect(await screen.findByRole('tab', { name: 'Overview' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(tabNames()).toEqual(['Overview', 'Settings', 'Machine']);
  });

  it('shows the activity in one card: the timeline, the figures and the jobs per day', async () => {
    onNovember4();
    setUp(runner(), ALL, DEFAULT_KEYS, true, ACTIVITY);

    expect(await screen.findByText('Jobs, Oct 12 – Today')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '412 jobs, Oct 12 – Today' })).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: '412 jobs since the runner joined, by day' }),
    ).toBeInTheDocument();
    expect(screen.getByText('396 of 412 completed')).toBeInTheDocument();
  });

  it('changes the period with a preset, and the stats follow', async () => {
    onNovember4();
    setUp(runner(), ALL, DEFAULT_KEYS, true, ACTIVITY);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('radio', { name: '7\u00a0d' }));

    expect(navigate).toHaveBeenCalledWith('/acme/runners/a1?tab=activity&period=7d', {
      replace: true,
    });
    expect(await screen.findByText('Jobs, Oct 29 – Today')).toBeInTheDocument();
    expect(periodsAsked()).toContainEqual({ from: '2026-10-29', to: '2026-11-04' });
  });

  it('moves an edge of the window with the arrows: a day, or a week with Shift', async () => {
    onNovember4();
    setUp(runner(), ALL, DEFAULT_KEYS, true, '?tab=activity&from=2026-10-20&to=2026-10-30');
    const user = userEvent.setup();

    const start = await screen.findByRole('slider', { name: 'Start of the period, Oct 20' });
    start.focus();
    await user.keyboard('{ArrowRight}');

    expect(navigate).toHaveBeenLastCalledWith(
      '/acme/runners/a1?tab=activity&from=2026-10-21&to=2026-10-30',
      { replace: true },
    );

    const end = screen.getByRole('slider', { name: 'End of the period, Oct 30' });
    end.focus();
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}');

    expect(navigate).toHaveBeenLastCalledWith(
      '/acme/runners/a1?tab=activity&from=2026-10-21&to=2026-11-04',
      { replace: true },
    );
    expect(screen.getByText('Jobs, Oct 21 – Today')).toBeInTheDocument();
  });

  it('keeps the period of a link, and gives its number of days', async () => {
    onNovember4();
    setUp(runner(), ALL, DEFAULT_KEYS, true, '?tab=activity&from=2026-10-20&to=2026-10-30');

    expect(await screen.findByText('Jobs, Oct 20 – Oct 30')).toBeInTheDocument();
    expect(screen.getByText('11 days')).toBeInTheDocument();
    expect(periodsAsked()).toContainEqual({ from: '2026-10-20', to: '2026-10-30' });
  });

  it('gives one line for a runner that joined today, and opens its jobs', async () => {
    onNovember4();
    setUp(runner({ createdAt: '2026-11-04T08:00:00.000Z' }), ALL, DEFAULT_KEYS, true, ACTIVITY);
    const user = userEvent.setup();

    expect(await screen.findByText('412 jobs since the runner joined today.')).toBeInTheDocument();
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: '7\u00a0d' })).not.toBeInTheDocument();
    expect(periodsAsked()).toEqual([{ from: '2026-11-04', to: '2026-11-04' }]);

    await user.click(screen.getByRole('button', { name: 'See the 412 jobs' }));

    expect(navigate).toHaveBeenLastCalledWith('/acme/runners/a1?tab=jobs', { replace: true });
  });

  it('gives the chart of each day with no timeline to a runner that joined a few days ago', async () => {
    onNovember4();
    setUp(runner({ createdAt: '2026-11-02T08:00:00.000Z' }), ALL, DEFAULT_KEYS, true, ACTIVITY);

    expect(
      await screen.findByText('The runner joined on Nov 2. The chart shows each day since.'),
    ).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: '412 jobs, Nov 2 – Today' })).toBeInTheDocument();
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: '7\u00a0d' })).not.toBeInTheDocument();
  });

  it('shows a short block with the next step for a runner with no ended job', async () => {
    onNovember4();
    setUp(runner({ createdAt: '2026-11-02T08:00:00.000Z' }), ALL, DEFAULT_KEYS, true, ACTIVITY);
    apps.getRunnerStats.mockResolvedValue({
      runnerId: runner().id,
      outcomes: outcomes(0, 0),
      medianMs: null,
      p95Ms: null,
      days: [],
    });
    const user = userEvent.setup();

    expect(await screen.findByRole('heading', { name: 'No ended job yet' })).toBeInTheDocument();
    expect(screen.queryByText('Jobs per day')).not.toBeInTheDocument();
    const open = screen.getByRole('button', { name: 'Open the projects' });
    // The icon of the projects page in the rail.
    expect(open.querySelector('svg')).toHaveClass('lucide-workflow');
    await user.click(open);

    expect(navigate).toHaveBeenCalledWith('/acme/projects', undefined);
  });

  it('tells where the jobs of a disabled runner are when its period has none', async () => {
    onNovember4();
    const disabled = runner({ disabledAt: '2026-10-25T10:00:00.000Z', connected: false });
    setUp(disabled, ALL, DEFAULT_KEYS, true, '?tab=activity&period=7d');
    apps.getRunnerStats = vi.fn((_id: string, period: { from: string }) =>
      Promise.resolve({
        runnerId: disabled.id,
        outcomes: period.from === '2026-10-12' ? outcomes(20, 2) : outcomes(0, 0),
        medianMs: null,
        p95Ms: null,
        days: [],
      }),
    );

    expect(
      await screen.findByText(
        'No job in this period. Drag the timeline window before Oct 25 to see the jobs.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Oct 29 – Today · disabled since Oct 25')).toBeInTheDocument();
    expect(screen.getByText('No ended job')).toBeInTheDocument();
    expect(screen.getAllByText('Disabled since Oct 25').length).toBeGreaterThan(0);
  });

  it('keeps the header on an error, with the kind of the page as its title and no action', async () => {
    beforeRender = () => apps.getApp.mockRejectedValue(new Error('raw text'));
    setUp();

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    const title = screen.getByRole('heading', { level: 1, name: 'Runner' });
    expect(within(title.closest('header')!).queryByRole('button')).not.toBeInTheDocument();
  });

  it('ends with a space under the last card, above a floating button at the bottom right', async () => {
    const { container } = setUp();

    await screen.findByRole('heading', { name: 'build-linux-01' });

    expect(container.firstElementChild).toHaveClass('pb-20');
  });

  it('opens the install step to connect a runner that never said hello, with no code on open', async () => {
    setUp(runner({ connected: false, lastSeenAt: '', host: null, runningJobs: 0 }));
    apps.listJobPage.mockResolvedValue({ jobs: [], more: false });
    const user = userEvent.setup();

    expect(await screen.findByText('Connect this runner')).toBeInTheDocument();
    const finish = await screen.findAllByRole('button', { name: 'Finish setup' });
    await user.click(finish[0]);

    expect(navigate).toHaveBeenCalledWith(
      '/acme/runners/01JBX7AAAAAAAAAAAAAAAAK2M/connect',
      undefined,
    );
    expect(apps.createJoinCode).not.toHaveBeenCalled();
    expect(screen.queryByText('Success rate')).not.toBeInTheDocument();
  });

  it('opens the install step for a new join code from the menu of the header', async () => {
    setUp();
    const user = userEvent.setup();

    await openMenu(user);
    await user.click(await findFloating('menuitem', 'New join code'));

    expect(navigate).toHaveBeenCalledWith(
      '/acme/runners/01JBX7AAAAAAAAAAAAAAAAK2M/connect',
      undefined,
    );
  });

  it('gives in the menu of the header the actions of the runner, the destructive ones last', async () => {
    setUp();
    const user = userEvent.setup();

    await openMenu(user);
    await findFloating('menuitem', 'Copy the ID');

    expect(menuItems()).toEqual(['New join code', 'Copy the ID', 'Disable…', 'Delete the runner…']);
  });

  it('gives the command for the system of a runner with another version', async () => {
    setUp(runner({ host: { ...host, version: '0.6.0' } }), ALL, DEFAULT_KEYS, true, MACHINE);

    expect(
      await screen.findByText('This runner has version 0.6.0. The server has version 0.7.0.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/install\.sh \| sh -s -- --update/)).toBeInTheDocument();
    expect(screen.getByText(/scylla-runner:0\.7\.0$/)).toBeInTheDocument();
  });

  it('shows an outdated runner with the version of the server in badges, and its update command', async () => {
    setUp(
      runner({ host: { ...host, protocol: 0, build: '' }, compatibility: 'outdated' }),
      ALL,
      DEFAULT_KEYS,
      true,
      MACHINE,
    );

    await screen.findByText('Runner version');
    await userEvent.hover(within(machineValue('Runner version')).getByText('0.7.0'));

    expect(await findTooltip()).toHaveTextContent(
      'This runner is older than the server. It runs only the jobs that it can run.',
    );
    await waitFor(() => expect(machineValue('Server version')).toHaveTextContent('0.7.0'));
    expect(screen.getByText(/install\.sh \| sh -s -- --update/)).toBeInTheDocument();
    expect(screen.queryByText(/protocol/)).not.toBeInTheDocument();
    expect(screen.queryByText(/This runner has version/)).not.toBeInTheDocument();
  });

  it('tells in the badge of its version that the server refuses the runner', async () => {
    setUp(
      runner({ host: { ...host, protocol: 0 }, compatibility: 'unsupported' }),
      ALL,
      DEFAULT_KEYS,
      true,
      MACHINE,
    );

    await screen.findByText('Runner version');
    await userEvent.hover(within(machineValue('Runner version')).getByText('0.7.0'));

    expect(await findTooltip()).toHaveTextContent(
      'This runner is too old for the server. The server refuses it until you update it.',
    );
  });

  it('asks for a new runner for a feature that its protocol does not have', async () => {
    setUp(
      runner({
        host: { ...host, protocol: 0, features: [] },
        compatibility: 'outdated',
        missingFeatures: ['checkout'],
      }),
      ALL,
      DEFAULT_KEYS,
      true,
      MACHINE,
    );

    await userEvent.hover(await screen.findByText('checkout'));

    expect(await findTooltip()).toHaveTextContent('Update the runner');
  });

  it('asks for git on a runner with the protocol and no checkout', async () => {
    setUp(
      runner({ host: { ...host, features: [] }, missingFeatures: ['checkout'] }),
      ALL,
      DEFAULT_KEYS,
      true,
      MACHINE,
    );

    await userEvent.hover(await screen.findByText('checkout'));

    expect(await findTooltip()).toHaveTextContent('Install Git on this machine');
    expect(screen.queryByText(/sh -s -- --update/)).not.toBeInTheDocument();
  });

  it('asks no update of a runner of the release of a server build with its commit', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, MACHINE, '0.7.0+240da00');

    await waitFor(() => expect(machineValue('Server version')).toHaveTextContent('0.7.0+240da00'));
    expect(machineValue('Runner version')).toHaveTextContent('0.7.0');
    expect(screen.queryByText(/sh -s -- --update/)).not.toBeInTheDocument();
  });

  it('shows None for a runner with no container runtime and no feature', async () => {
    setUp(
      runner({ host: { ...host, containerRuntime: '', features: [] } }),
      ALL,
      DEFAULT_KEYS,
      true,
      MACHINE,
    );

    expect(await screen.findByText('Container runtime')).toBeInTheDocument();
    expect(machineValue('Container runtime')).toHaveTextContent('None');
    expect(machineValue('Features')).toHaveTextContent('None');
  });

  it('shows the program of the runner and its version on the machine tab', async () => {
    setUp(
      runner({ host: { ...host, program: 'acme-runner', programVersion: '1.2.0' } }),
      ALL,
      DEFAULT_KEYS,
      true,
      MACHINE,
    );

    expect(await screen.findByText('Program', { selector: 'dt' })).toBeInTheDocument();
    expect(machineValue('Program')).toHaveTextContent('acme-runner 1.2.0');
    expect(machineValue('Runner version')).toHaveTextContent('0.7.0');
  });

  it('shows scylla-runner as the program of a runner that gives none, also on the overview', async () => {
    setUp();

    expect(await screen.findByText('Program', { selector: 'dt' })).toBeInTheDocument();
    expect(machineValue('Program')).toHaveTextContent('scylla-runner 0.7.0');
  });

  it('gives no official update command to a runner with another program, and names the program', async () => {
    setUp(
      runner({
        host: { ...host, version: '0.6.0', program: 'acme-runner', programVersion: '1.2.0' },
      }),
      ALL,
      DEFAULT_KEYS,
      true,
      MACHINE,
    );

    expect(
      await screen.findByText(
        'To update it, install a new version of this program on its machine. The official update command does not apply to it.',
      ),
    ).toBeInTheDocument();
    const name = screen.getAllByText('acme-runner', { selector: 'code' });
    expect(name.length).toBeGreaterThan(0);
    expect(name[0].parentElement).toHaveTextContent('This runner runs another program: acme-runner');
    expect(screen.queryByText(/sh -s -- --update/)).not.toBeInTheDocument();
    expect(screen.queryByText(/scylla-runner:0\.7\.0$/)).not.toBeInTheDocument();
  });

  it('gives no update command to a runner with the version of the server', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, MACHINE);

    expect(await screen.findByText('Container runtime')).toBeInTheDocument();
    await waitFor(() => expect(apps.getServerInfo).toHaveBeenCalled());
    expect(screen.queryByText(/sh -s -- --update/)).not.toBeInTheDocument();
  });

  it('gives the uninstall commands of a Windows runner, with no Docker command', async () => {
    setUp(runner({ host: { ...host, os: 'windows' } }), ALL, DEFAULT_KEYS, true, MACHINE);

    expect(await screen.findByText(/install\.ps1\)\)\) -Uninstall/)).toBeInTheDocument();
    expect(screen.queryByText(/docker volume rm/)).not.toBeInTheDocument();
  });

  it('gives no official uninstall command to a runner with another program, and names the program', async () => {
    setUp(
      runner({ host: { ...host, program: 'acme-runner', programVersion: '1.2.0' } }),
      ALL,
      DEFAULT_KEYS,
      true,
      MACHINE,
    );

    expect(
      await screen.findByText(
        'To remove it from its machine, use the uninstall steps of this program. The official uninstall command does not apply to it.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('acme-runner', { selector: 'code' })).toBeInTheDocument();
    expect(screen.queryByText(/--uninstall|docker volume rm/)).not.toBeInTheDocument();
    expect(
      screen.queryByText('To remove the runner from its machine, run this on the machine:'),
    ).not.toBeInTheDocument();
  });

  it('gives the Docker uninstall command also on Linux, because a container reports Linux', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, MACHINE);

    expect(await screen.findByText(/sh -s -- --uninstall/)).toBeInTheDocument();
    expect(screen.getByText(/docker volume rm scylla-runner/)).toBeInTheDocument();
  });

  it('shows a disabled runner and enables it from the banner', async () => {
    setUp(runner({ connected: false, runningJobs: 0, disabledAt: '2026-10-02T00:00:00.000Z' }));
    const user = userEvent.setup();

    expect(await screen.findByText(/Disabled since/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Enable' }));

    await waitFor(() => expect(apps.enableApp).toHaveBeenCalledWith('01JBX7AAAAAAAAAAAAAAAAK2M'));
  });

  it('disables a runner from the menu of the header, after a confirmation', async () => {
    setUp();
    const user = userEvent.setup();

    await openMenu(user);
    await user.click(await findFloating('menuitem', 'Disable…'));
    const confirm = await screen.findByRole('alertdialog');
    await user.click(within(confirm).getByRole('button', { name: 'Disable' }));

    await waitFor(() => expect(apps.disableApp).toHaveBeenCalledTimes(1));
  });

  it('disables a runner from its settings too', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, SETTINGS);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Disable…' }));
    const confirm = await screen.findByRole('alertdialog');
    await user.click(within(confirm).getByRole('button', { name: 'Disable' }));

    await waitFor(() => expect(apps.disableApp).toHaveBeenCalledTimes(1));
  });

  it('gives the runner some projects in place of the workspace', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, SETTINGS);
    const user = userEvent.setup();

    await screen.findByText('All projects of acme');
    await user.click(screen.getByRole('button', { name: 'Change' }));
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.click(within(dialog).getByRole('radio', { name: 'Some projects' }));
    await user.click(await within(dialog).findByRole('checkbox', { name: 'web' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(apps.changeRunner).toHaveBeenCalledWith('ws-1', '01JBX7AAAAAAAAAAAAAAAAK2M', [
        { kind: 'grant', projectId: 'p-web' },
        { kind: 'revoke', projectId: null },
      ]),
    );
  });

  it('shows the labels of an admin apart from the labels of the machine, and changes them', async () => {
    setUp(
      runner({ labels: ['deploy'], automaticLabels: ['linux', 'x64'] }),
      [...ALL, Permission.SET_APP_LABELS],
      DEFAULT_KEYS,
      true,
      SETTINGS,
    );
    const user = userEvent.setup();

    const admin = await screen.findByRole('list', { name: 'From an admin' });
    const machine = screen.getByRole('list', { name: 'From the machine' });
    expect(within(admin).getAllByRole('listitem').map(item => item.textContent?.trim())).toEqual([
      'deploy',
    ]);
    expect(within(machine).getAllByRole('listitem').map(item => item.textContent?.trim())).toEqual(
      ['linux', 'x64'],
    );
    await user.click(screen.getByRole('button', { name: 'Change the labels' }));
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    const field = within(dialog).getByRole('textbox', { name: 'New label' });
    expect(field).toHaveFocus();
    await user.type(field, 'Prod Host{Enter}');
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Use 1 to 32 lower case letters');
    expect(field).toHaveAccessibleDescription(/Use 1 to 32 lower case letters/);
    await user.clear(field);
    await user.type(field, 'gpu{Enter}');
    await user.click(within(dialog).getByRole('button', { name: 'Remove deploy' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(apps.setLabels).toHaveBeenCalledWith('01JBX7AAAAAAAAAAAAAAAAK2M', ['gpu']),
    );
  });

  it('saves a label that is typed with no Enter, and not one that the list refuses', async () => {
    setUp(
      runner({ labels: ['deploy'] }),
      [...ALL, Permission.SET_APP_LABELS],
      DEFAULT_KEYS,
      true,
      SETTINGS,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Change the labels' }));
    const field = await screen.findByRole('textbox', { name: 'New label' });
    await userEvent.type(field, 'deploy');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveFocus();
    expect(apps.setLabels).not.toHaveBeenCalled();

    await userEvent.clear(field);
    await userEvent.type(field, 'gpu');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(apps.setLabels).toHaveBeenCalledWith('01JBX7AAAAAAAAAAAAAAAAK2M', ['deploy', 'gpu']),
    );
  });

  it('shows the labels that the runner suggests apart, with no label that it already has, and adds one', async () => {
    setUp(
      runner({
        labels: ['deploy'],
        automaticLabels: ['linux', 'x64'],
        host: { ...host, suggestedLabels: ['gpu', 'deploy', 'linux', 'cuda'] },
      }),
      [...ALL, Permission.SET_APP_LABELS],
      DEFAULT_KEYS,
      true,
      SETTINGS,
    );
    const user = userEvent.setup();

    const suggested = await screen.findByRole('list', { name: 'Suggested by the runner' });
    expect(
      within(suggested).getAllByRole('listitem').map(item => item.textContent?.trim()),
    ).toEqual(['gpu', 'cuda']);
    expect(
      screen.getByText(
        'The runner suggests these labels. A suggested label places no job until an admin adds it.',
      ),
    ).toBeInTheDocument();
    await user.click(within(suggested).getByRole('button', { name: 'Add the label gpu' }));

    await waitFor(() =>
      expect(apps.setLabels).toHaveBeenCalledWith('01JBX7AAAAAAAAAAAAAAAAK2M', ['deploy', 'gpu']),
    );
  });

  it('disables the suggested labels of a runner at the limit of labels, and tells why', async () => {
    const labels = Array.from({ length: 16 }, (_, index) => `l${index}`);
    setUp(
      runner({ labels, host: { ...host, suggestedLabels: ['gpu'] } }),
      [...ALL, Permission.SET_APP_LABELS],
      DEFAULT_KEYS,
      true,
      SETTINGS,
    );
    const user = userEvent.setup();

    const add = await screen.findByRole('button', { name: 'Add the label gpu' });
    expect(add).toBeDisabled();
    expect(
      screen.getByText('A runner has at most 16 labels. Remove one to add a suggestion.'),
    ).toBeInTheDocument();
    await user.click(add);
    expect(apps.setLabels).not.toHaveBeenCalled();
  });

  it('shows the suggested labels with no action to a user who may not change the labels', async () => {
    setUp(
      runner({ host: { ...host, suggestedLabels: ['gpu'] } }),
      ALL,
      DEFAULT_KEYS,
      true,
      SETTINGS,
    );

    const suggested = await screen.findByRole('list', { name: 'Suggested by the runner' });
    expect(within(suggested).getByText('gpu')).toBeInTheDocument();
    expect(within(suggested).queryByRole('button')).not.toBeInTheDocument();
  });

  it('gives the change of the labels only to an admin of the workspace', async () => {
    setUp(runner({ labels: ['deploy'] }), ALL, DEFAULT_KEYS, true, SETTINGS);

    expect(await screen.findByRole('list', { name: 'From an admin' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change the labels' })).not.toBeInTheDocument();
    expect(screen.getByText('After the first connection')).toBeInTheDocument();
  });

  it('gives the icon of a runner to an admin of the workspace, who resets it or picks one', async () => {
    setUp(
      runner({ icon: { kind: 'glyph', name: 'server', color: 'chart-3' } }),
      [...ALL, Permission.SET_APP_ICON],
      DEFAULT_KEYS,
      true,
      SETTINGS,
    );
    const user = userEvent.setup();

    expect(await screen.findByRole('heading', { name: 'Runner icon' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    await waitFor(() =>
      expect(apps.setIcon).toHaveBeenCalledWith('01JBX7AAAAAAAAAAAAAAAAK2M', { kind: 'default' }),
    );
    const card = screen.getByRole('heading', { name: 'Runner icon' }).closest<HTMLElement>(
      '[data-slot="card"]',
    )!;
    await user.click(within(card).getByRole('button', { name: 'Change the icon…' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(apps.setIcon).toHaveBeenLastCalledWith('01JBX7AAAAAAAAAAAAAAAAK2M', {
        kind: 'glyph',
        name: 'server',
        color: 'chart-3',
      }),
    );
  });

  it('opens the icon from the avatar of the header, for an admin of the workspace', async () => {
    setUp(runner(), [...ALL, Permission.SET_APP_ICON]);
    const user = userEvent.setup();

    const header = (await screen.findByRole('heading', { level: 1 })).closest('header')!;
    const avatar = within(header).getByRole('button', { name: 'Change the icon…' });
    expect(avatar).toHaveClass('cursor-pointer');
    avatar.focus();
    await user.keyboard('{Enter}');

    expect(await screen.findByRole('dialog', { name: 'Runner icon' })).toBeInTheDocument();
  });

  it('opens the icon from the menu of the header too', async () => {
    setUp(runner(), [...ALL, Permission.SET_APP_ICON]);
    const user = userEvent.setup();

    await openMenu(user);
    await user.click(await findFloating('menuitem', 'Change the icon…'));

    expect(await screen.findByRole('dialog', { name: 'Runner icon' })).toBeInTheDocument();
  });

  it('gives the change of the icon only to an admin of the workspace', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, SETTINGS);
    const user = userEvent.setup();

    expect(await screen.findByRole('heading', { name: 'Labels' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Runner icon' })).not.toBeInTheDocument();
    const header = screen.getByRole('heading', { level: 1 }).closest('header')!;
    expect(within(header).queryByRole('button', { name: 'Change the icon…' })).toBeNull();
    await openMenu(user);
    await findFloating('menuitem', 'Copy the ID');
    expect(menuItems()).not.toContain('Change the icon…');
  });

  describe('the jobs at once', () => {
    const ADMIN = [...ALL, Permission.SET_APP_CAPACITY];
    const ID = '01JBX7AAAAAAAAAAAAAAAAK2M';
    /** The admin chose 2, and the machine gives 4. */
    const setHere = (patch: Record<string, unknown> = {}) =>
      runner({ capacity: 2, host: { ...host, capacity: 4 }, ...patch });

    const capacityCard = async () =>
      within(
        (await screen.findByRole('heading', { name: 'Jobs at once' })).closest<HTMLElement>(
          '[data-slot="card"]',
        )!,
      );

    const openDialog = async (user: ReturnType<typeof userEvent.setup>) => {
      await user.click(await screen.findByRole('button', { name: 'Change the jobs at once' }));
      const dialog = await screen.findByRole('dialog', { name: 'Change the jobs at once' });
      await focusSettled();
      return { dialog, field: within(dialog).getByLabelText('Jobs at once') };
    };

    it('shows one number, with no way back, when the machine gives it', async () => {
      setUp(runner(), ADMIN, DEFAULT_KEYS, true, SETTINGS);

      const card = await capacityCard();
      expect(card.getByText('2')).toBeInTheDocument();
      expect(card.getByText('The machine gives this number.')).toBeInTheDocument();
      expect(card.queryByRole('button', { name: /^Go back/ })).toBeNull();
    });

    it('goes back to the number of the machine in one click, and keeps the focus in the card', async () => {
      setUp(setHere(), ADMIN, DEFAULT_KEYS, true, SETTINGS);
      teardown.push(keepFocusInPage(document));
      const user = userEvent.setup();

      const card = await capacityCard();
      expect(card.getByText('2')).toBeInTheDocument();
      expect(card.getByText('Set here. The machine gives 4.')).toBeInTheDocument();
      apps.getApp.mockResolvedValue({ app: setHere({ capacity: 4 }), keys: DEFAULT_KEYS });
      await user.click(card.getByRole('button', { name: 'Go back to 4' }));

      await waitFor(() => expect(apps.setCapacity).toHaveBeenCalledWith(ID, 4));
      expect(await card.findByText('The machine gives this number.')).toBeInTheDocument();
      expect(card.queryByRole('button', { name: /^Go back/ })).toBeNull();
      expect(toast.success).toHaveBeenCalledWith('Jobs at once: 4');
      await waitFor(() =>
        expect(document.activeElement?.closest('[data-slot="card"]')).toContainElement(card.getByText('4')),
      );
    });

    it('sends one call for two clicks on the way back', async () => {
      setUp(setHere(), ADMIN, DEFAULT_KEYS, true, SETTINGS);
      apps.setCapacity.mockReturnValue(new Promise(() => {}));
      const user = userEvent.setup();

      const back = (await capacityCard()).getByRole('button', { name: 'Go back to 4' });
      await user.click(back);
      await waitFor(() => expect(back).toHaveAttribute('aria-disabled', 'true'));
      await user.click(back);

      expect(apps.setCapacity).toHaveBeenCalledTimes(1);
    });

    it('sends one call for two clicks on the way back in the same instant, and can try again', async () => {
      setUp(setHere(), ADMIN, DEFAULT_KEYS, true, SETTINGS);
      let fail = (_: Error) => {};
      apps.setCapacity.mockReturnValue(new Promise((_, reject) => (fail = reject)));

      const back = (await capacityCard()).getByRole('button', { name: 'Go back to 4' });
      // Two clicks before the page renders again: the button is not off yet.
      back.click();
      back.click();
      await waitFor(() => expect(back).toHaveAttribute('aria-disabled', 'true'));
      expect(apps.setCapacity).toHaveBeenCalledTimes(1);

      fail(new ScyllaError('no', { code: 'UNAVAILABLE' }));
      await waitFor(() => expect(back).not.toHaveAttribute('aria-disabled'));
      back.click();
      await waitFor(() => expect(apps.setCapacity).toHaveBeenCalledTimes(2));
    });

    it('changes the number in a dialog that opens on the number in use', async () => {
      setUp(setHere(), ADMIN, DEFAULT_KEYS, true, SETTINGS);
      const user = userEvent.setup();

      const { dialog, field } = await openDialog(user);
      expect(field).toHaveFocus();
      expect(field).toHaveValue('2');
      expect(field).toHaveAttribute('inputmode', 'numeric');
      expect(field).toHaveAccessibleDescription('From 1 to 256. The machine gives 4.');
      await user.clear(field);
      await user.type(field, ' 3 {Enter}');

      await waitFor(() => expect(apps.setCapacity).toHaveBeenCalledWith(ID, 3));
      await waitFor(() => expect(dialog).not.toBeInTheDocument());
    });

    it('sends no wrong number, and says why under the field', async () => {
      setUp(setHere(), ADMIN, DEFAULT_KEYS, true, SETTINGS);
      const user = userEvent.setup();

      const { dialog, field } = await openDialog(user);
      const save = within(dialog).getByRole('button', { name: 'Save' });
      for (const wrong of ['0', '257', '1.5', 'abc']) {
        await user.clear(field);
        await user.type(field, wrong);
        await user.click(save);
        expect(field).toHaveAccessibleDescription(/Type a whole number from 1 to 256\./);
        expect(field).toHaveFocus();
      }
      await user.clear(field);
      await user.click(save);

      expect(field).toHaveAccessibleDescription(/Fill in this field\./);
      expect(apps.setCapacity).not.toHaveBeenCalled();
    });

    it('sends nothing for the same number, and says it', async () => {
      setUp(setHere(), ADMIN, DEFAULT_KEYS, true, SETTINGS);
      const user = userEvent.setup();

      const { dialog } = await openDialog(user);
      await user.click(within(dialog).getByRole('button', { name: 'Save' }));

      expect(toast.info).toHaveBeenCalledWith('No changes to save.', { id: 'no-changes' });
      await waitFor(() => expect(dialog).not.toBeInTheDocument());
      expect(apps.setCapacity).not.toHaveBeenCalled();
    });

    it('keeps the dialog and the typed number after a refusal', async () => {
      setUp(setHere(), ADMIN, DEFAULT_KEYS, true, SETTINGS);
      apps.setCapacity.mockRejectedValue(new ScyllaError('no', { code: 'UNAVAILABLE' }));
      const user = userEvent.setup();

      const { dialog, field } = await openDialog(user);
      await user.clear(field);
      await user.type(field, '8{Enter}');

      await waitFor(() => expect(apps.setCapacity).toHaveBeenCalled());
      await waitFor(() => expect(field).toBeEnabled());
      expect(dialog).toBeInTheDocument();
      expect(field).toHaveValue('8');
    });

    it('gives no button to a user who may not change it, and says who can', async () => {
      setUp(setHere(), ALL, DEFAULT_KEYS, true, SETTINGS);

      const card = await capacityCard();
      expect(card.getByText('Set here. The machine gives 4.')).toBeInTheDocument();
      expect(card.getByText(/^Only workspace admins can change it here\./)).toBeInTheDocument();
      expect(card.queryByRole('button')).toBeNull();
    });

    it('has no number to change before the first connection', async () => {
      const never = { connected: false, lastSeenAt: '', host: null, runningJobs: 0, capacity: 0 };
      setUp(runner(never), ADMIN, DEFAULT_KEYS, true, SETTINGS);

      const card = await capacityCard();
      expect(card.getByText('After the first connection')).toBeInTheDocument();
      expect(card.queryByText(/change it here/i)).toBeNull();
      expect(card.queryByText('0')).toBeNull();
      expect(card.queryByRole('button')).toBeNull();
    });

    it('shows the number in use on the machine card too', async () => {
      setUp(setHere({ capacity: 3 }), ALL, DEFAULT_KEYS, true, MACHINE);

      expect((await screen.findByText('Jobs at once')).nextElementSibling).toHaveTextContent('3');
    });
  });

  describe('the slots of the card "Now"', () => {
    const nowCard = async () =>
      (await screen.findByRole('heading', { name: 'Now' })).closest<HTMLElement>(
        '[data-slot="card"]',
      )!;
    const slotsOf = (card: HTMLElement) => [
      ...card.querySelectorAll<HTMLElement>('[data-slot="chart-slot"]'),
    ];

    it('shows each job above a lower limit, and when the next one starts', async () => {
      setUp(runner({ runningJobs: 4, capacity: 2 }));

      const card = await nowCard();
      expect(within(card).getByText('Above the limit: 4 jobs for 2 slots')).toBeInTheDocument();
      expect(
        within(card).getByText('The runner takes a new job when fewer than 2 run.'),
      ).toBeInTheDocument();
      expect(slotsOf(card).map(slot => slot.classList.contains('bg-primary/40'))).toEqual([
        false,
        false,
        true,
        true,
      ]);
    });

    it('keeps the empty slots of an offline runner, and promises no next job', async () => {
      setUp(runner({ connected: false, runningJobs: 4, capacity: 2 }));

      const card = await nowCard();
      expect(slotsOf(card).map(slot => slot.dataset.state)).toEqual(['offline', 'offline']);
      expect(slotsOf(card)[0]).not.toHaveClass('bg-primary/40');
      expect(within(card).queryByText(/^The runner takes a new job/)).toBeNull();
    });
  });

  it('gives each key the height of a list row, also a revoked one', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, MACHINE);

    expect((await screen.findByText('Active')).closest('tr')).toHaveClass('h-14');
    expect(screen.getByText(/Revoked on/).closest('tr')).toHaveClass(
      'h-14',
      'text-muted-foreground',
    );
  });

  it('keeps the place of the menu on a revoked key, and names the column for the screen readers', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, MACHINE);

    const revoked = (await screen.findByText(/Revoked on/)).closest('tr') as HTMLElement;
    expect(within(revoked).queryByRole('button')).not.toBeInTheDocument();
    expect(revoked.querySelector('[data-slot="row-actions"]')).toBeInTheDocument();
    const header = screen.getByRole('columnheader', { name: 'Actions' });
    expect(within(header).getByText('Actions')).toHaveClass('sr-only');
  });

  it('renames a key', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, MACHINE);
    const user = userEvent.setup();

    expect(await screen.findByText('Active')).toBeInTheDocument();
    expect(screen.getByText(/Revoked on/)).toBeInTheDocument();
    await user.click(
      await screen.findByRole('button', { name: 'Actions for build-linux-01.acme.lan' }),
    );
    await user.click(await findFloating('menuitem', 'Rename'));
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    const input = within(dialog).getByLabelText('Name');
    await user.clear(input);
    await user.type(input, 'gpu-box');
    await user.click(within(dialog).getByRole('button', { name: 'Rename' }));

    await waitFor(() =>
      expect(apps.renameKey).toHaveBeenCalledWith(
        '01JBX7AAAAAAAAAAAAAAAAK2M',
        'k-active-01JBX9QF7T',
        'gpu-box',
      ),
    );
  });

  it('renames a key in a form dialog that refuses a name of spaces only', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, MACHINE);
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('button', { name: 'Actions for build-linux-01.acme.lan' }),
    );
    await user.click(await findFloating('menuitem', 'Rename'));
    const dialog = await screen.findByRole('dialog', { name: 'Rename key' });
    await focusSettled();

    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveAttribute(
      'data-dialog-dismiss',
    );
    const input = within(dialog).getByLabelText('Name');
    expect(input).toHaveAttribute('aria-required', 'true');
    await user.clear(input);
    await user.type(input, '   ');
    await user.click(within(dialog).getByRole('button', { name: 'Rename' }));
    expect(input).toHaveAccessibleDescription(expect.stringContaining('Fill in this field.'));
    expect(dialog).toBeInTheDocument();
  });

  it('keeps the dialog of the access open, with Cancel off, while the change runs', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, SETTINGS);
    apps.changeRunner.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();

    await screen.findByText('All projects of acme');
    await user.click(screen.getByRole('button', { name: 'Change' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change access' });
    await focusSettled();
    expect(dialog).toHaveAttribute('data-size', 'lg');
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' });
    expect(cancel).toHaveAttribute('data-dialog-dismiss');

    await user.click(within(dialog).getByRole('radio', { name: 'Some projects' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(within(dialog).getByText('Choose at least one project.')).toBeInTheDocument();
    expect(apps.changeRunner).not.toHaveBeenCalled();
    await user.click(await within(dialog).findByRole('checkbox', { name: 'web' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(cancel).toBeDisabled());
    expect(screen.getByRole('dialog', { name: 'Change access' })).toBeInTheDocument();
  });

  it('keeps the dialog of the labels open, with Cancel off, while the change runs', async () => {
    const permissions = [...ALL, Permission.SET_APP_LABELS];
    setUp(runner({ labels: ['deploy'] }), permissions, DEFAULT_KEYS, true, SETTINGS);
    apps.setLabels.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Change the labels' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change the labels' });
    await focusSettled();
    expect(dialog).toHaveAttribute('data-size', 'lg');
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' });
    expect(cancel).toHaveAttribute('data-dialog-dismiss');

    await user.click(within(dialog).getByRole('button', { name: 'Remove deploy' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(cancel).toBeDisabled());
    expect(screen.getByRole('dialog', { name: 'Change the labels' })).toBeInTheDocument();
  });

  it('keeps the dialog of the labels open on Escape while the change runs', async () => {
    const permissions = [...ALL, Permission.SET_APP_LABELS];
    setUp(runner({ labels: ['deploy'] }), permissions, DEFAULT_KEYS, true, SETTINGS);
    apps.setLabels.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Change the labels' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change the labels' });
    await focusSettled();
    await user.click(within(dialog).getByRole('button', { name: 'Remove deploy' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    const close = within(dialog).getByRole('button', { name: 'Close' });
    await waitFor(() => expect(close).toBeDisabled());

    await user.keyboard('{Escape}');

    expect(screen.getByRole('dialog', { name: 'Change the labels' })).toBeInTheDocument();
  });

  it('keeps the dialog of a key rename open on Escape while the rename runs', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, MACHINE);
    apps.renameKey.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('button', { name: 'Actions for build-linux-01.acme.lan' }),
    );
    await user.click(await findFloating('menuitem', 'Rename'));
    const dialog = await screen.findByRole('dialog', { name: 'Rename key' });
    await focusSettled();
    const input = within(dialog).getByLabelText('Name');
    await user.clear(input);
    await user.type(input, 'build-01');
    await user.click(within(dialog).getByRole('button', { name: 'Rename' }));
    const close = within(dialog).getByRole('button', { name: 'Close' });
    await waitFor(() => expect(close).toBeDisabled());

    await user.keyboard('{Escape}');

    expect(screen.getByRole('dialog', { name: 'Rename key' })).toBeInTheDocument();
  });

  it('deletes the runner from the menu of the header, only after its name is typed', async () => {
    setUp();
    const user = userEvent.setup();

    await openMenu(user);
    await user.click(await findFloating('menuitem', 'Delete the runner…'));
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    const confirm = within(dialog).getByRole('button', { name: 'Delete' });
    await user.click(confirm);
    expect(within(dialog).getByText('Type the name exactly as it shows.')).toBeInTheDocument();
    expect(apps.deleteApp).not.toHaveBeenCalled();
    expect(within(dialog).getByText(/Then remove the runner from its machine/)).toBeInTheDocument();
    expect(within(dialog).getByText(/sh -s -- --uninstall/)).toBeInTheDocument();
    await user.type(
      within(dialog).getByLabelText('Type build-linux-01 to confirm'),
      'build-linux-01',
    );
    await user.click(confirm);

    await waitFor(() => expect(apps.deleteApp).toHaveBeenCalledWith('01JBX7AAAAAAAAAAAAAAAAK2M'));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        'Runner deleted',
        expect.objectContaining({
          action: expect.objectContaining({ label: 'Copy uninstall command' }),
        }),
      ),
    );
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/acme/runners', undefined));
  });

  it('gives no official uninstall command on the delete of a runner with another program', async () => {
    setUp(runner({ host: { ...host, program: 'acme-runner', programVersion: '1.2.0' } }));
    const user = userEvent.setup();

    await openMenu(user);
    await user.click(await findFloating('menuitem', 'Delete the runner…'));
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    expect(
      within(dialog).queryByText(/Then remove the runner from its machine/),
    ).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/--uninstall|docker volume rm/)).not.toBeInTheDocument();
    expect(within(dialog).getByText('acme-runner', { selector: 'code' })).toBeInTheDocument();
    await user.type(
      within(dialog).getByLabelText('Type build-linux-01 to confirm'),
      'build-linux-01',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Runner deleted'));
    expect(toast.success).not.toHaveBeenCalledWith('Runner deleted', expect.anything());
  });

  it('asks nothing more about the runner after its delete from the settings: the server would refuse', async () => {
    onNovember4();
    setUp(runner(), ALL, DEFAULT_KEYS, true, SETTINGS);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Delete runner' }));
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.type(
      within(dialog).getByLabelText('Type build-linux-01 to confirm'),
      'build-linux-01',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/acme/runners', undefined));

    expect(apps.getApp).toHaveBeenCalledTimes(1);
    expect(apps.getRunnerStats).toHaveBeenCalledTimes(1);
  });

  it('deletes nothing when the typed name is not the name of the runner, and says so', async () => {
    onNovember4();
    setUp(runner(), ALL, DEFAULT_KEYS, true, SETTINGS);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Delete runner' }));
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    const field = within(dialog).getByLabelText('Type build-linux-01 to confirm');
    await user.type(field, 'build-linux');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(field).toHaveFocus());
    expect(field).toHaveAccessibleDescription('Type the name exactly as it shows.');
    expect(apps.deleteApp).not.toHaveBeenCalled();
  });

  it('hides the actions and the tabs that the user may not use', async () => {
    setUp(runner(), [Permission.READ_APP]);
    const user = userEvent.setup();

    expect(await screen.findByRole('heading', { name: 'build-linux-01' })).toBeInTheDocument();
    expect(tabNames()).toEqual(['Overview', 'Settings', 'Machine']);
    expect(screen.queryByText('Access and labels')).not.toBeInTheDocument();
    expect(screen.queryByText('Recent jobs')).not.toBeInTheDocument();
    await openMenu(user);
    await findFloating('menuitem', 'Copy the ID');
    expect(menuItems()).toEqual([
      'Copy the ID',
    ]);
    expect(apps.listJobPage).not.toHaveBeenCalled();
  });

  it('gives the keys and a new join code only to who may manage the apps, as the server does', async () => {
    setUp(runner(), [Permission.READ_APP, Permission.CREATE_APP], DEFAULT_KEYS, true, MACHINE);

    expect(await screen.findByText('Active')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New join code' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Actions for build-linux-01.acme.lan' }),
    ).not.toBeInTheDocument();
  });

  it('gives the keys and a new join code to the creator of the runner with no other right', async () => {
    localStorage.setItem('userId', 'u-maker');
    setUp(runner({ createdBy: 'u-maker' }), [Permission.READ_APP], DEFAULT_KEYS, true, MACHINE);
    const user = userEvent.setup();

    expect(await screen.findByRole('button', { name: 'New join code' })).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Actions for build-linux-01.acme.lan' }),
    );
    expect(await findFloating('menuitem', 'Rename')).toBeInTheDocument();
    expect(await findFloating('menuitem', 'Revoke')).toBeInTheDocument();
  });

  it('shows the runner with no stats to a reader of the apps who may not read the stats', async () => {
    setUp(runner(), [Permission.READ_APP]);

    expect(await screen.findByRole('heading', { name: 'build-linux-01' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Activity' })).not.toBeInTheDocument();
    expect(screen.queryByText('Success rate')).not.toBeInTheDocument();
    expect(apps.getRunnerStats).not.toHaveBeenCalled();
  });

  it('says so when each key is revoked', async () => {
    setUp(runner({ connected: false, runningJobs: 0 }), ALL, [
      key('k-old', 'build-old-01', '2026-11-04T00:00:00.000Z'),
    ]);

    expect(await screen.findByText('No active key')).toBeInTheDocument();
  });

  it('offers to give access to a runner with none, on the overview and in the settings', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, false);
    const user = userEvent.setup();

    expect(await screen.findByText('No access: this runner takes no job.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Manage' }));

    expect(navigate).toHaveBeenLastCalledWith('/acme/runners/a1?tab=settings', { replace: true });
    expect(await screen.findByRole('button', { name: 'Give access' })).toBeInTheDocument();
  });

  it('gives a runner with no job the next step in its list of jobs', async () => {
    setUp(runner({ runningJobs: 0 }), ALL, DEFAULT_KEYS, false, '?tab=jobs');
    apps.listJobPage.mockResolvedValue({ jobs: [], more: false });
    const user = userEvent.setup();

    expect(await screen.findByText('No job yet.')).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Give access' }));

    expect(navigate).toHaveBeenLastCalledWith('/acme/runners/a1?tab=settings', { replace: true });
  });
});

describe('the jobs of a runner', () => {
  const job = (index: number) => ({
    id: `job-${String(index).padStart(6, '0')}`,
    pipelineId: 'pl-1',
    projectId: 'p-api',
    status: 'completed',
    createdAt: '2026-11-04T14:00:00.000Z',
    startedAt: '2026-11-04T14:00:00.000Z',
    finishedAt: '2026-11-04T14:03:12.000Z',
  });
  const jobPage = (count: number, more: boolean) => ({
    jobs: Array.from({ length: count }, (_, index) => job(index)),
    more,
  });

  it('lists 10 jobs, then 10 more, with the count of each state in the filter', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, '?tab=jobs');
    apps.listJobPage.mockResolvedValue(jobPage(10, true));
    const user = userEvent.setup();

    expect(await screen.findAllByRole('link', { name: /api/ })).toHaveLength(10);
    expect(await screen.findByRole('radio', { name: /Failed/ })).toHaveTextContent('16');
    expect(screen.getByRole('radio', { name: /All/ })).toHaveTextContent('414');
    apps.listJobPage.mockResolvedValue(jobPage(20, false));
    await user.click(screen.getByRole('button', { name: 'Show 10 more' }));

    await waitFor(() => expect(screen.getAllByRole('link', { name: /api/ })).toHaveLength(20));
    // The place of the button folds: it is inert until then.
    for (const more of screen.queryAllByRole('button', { name: 'Show 10 more' })) {
      expect(leaves(more)).toBe(true);
    }
    expect(apps.listJobPage).toHaveBeenLastCalledWith('ws-1', '01JBX7AAAAAAAAAAAAAAAAK2M', {
      limit: 20,
      statuses: [],
      text: '',
    });
  });

  it('asks the server for the jobs of a state or a search, and clears them', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, '?tab=jobs');
    const user = userEvent.setup();

    await user.click(await screen.findByRole('radio', { name: /Failed/ }));
    await waitFor(() =>
      expect(apps.listJobPage).toHaveBeenLastCalledWith('ws-1', '01JBX7AAAAAAAAAAAAAAAAK2M', {
        limit: 10,
        statuses: ['failed', 'orphaned'],
        text: '',
      }),
    );

    apps.listJobPage.mockResolvedValue({ jobs: [], more: false });
    await user.type(screen.getByRole('searchbox', { name: /Search/ }), 'main');
    await waitFor(() =>
      expect(apps.listJobPage).toHaveBeenLastCalledWith('ws-1', '01JBX7AAAAAAAAAAAAAAAAK2M', {
        limit: 10,
        statuses: ['failed', 'orphaned'],
        text: 'main',
      }),
    );
    expect(await screen.findByText('No job matches.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear the filters' }));

    expect(screen.getByRole('radio', { name: /All/ })).toBeChecked();
    const search = screen.getByRole('searchbox', { name: 'Search the jobs' });
    expect(search).toHaveValue('');
    // The focus goes back to the field, for the next search.
    expect(search).toHaveFocus();
  });

  it('shows the error with a retry in the card when the jobs do not load, and not a skeleton', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, '?tab=jobs');
    apps.listJobPage.mockRejectedValue(new Error('raw text'));
    const user = userEvent.setup();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('data-size', 'compact');
    expect(within(alert).getByText("We couldn't load the jobs")).toBeInTheDocument();
    expect(alert).toHaveTextContent('Something went wrong. Try again in a moment.');
    expect(screen.queryByRole('status', { name: 'Loading…' })).not.toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search the jobs' })).toBeInTheDocument();

    apps.listJobPage.mockResolvedValue(jobPage(2, false));
    await user.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await screen.findAllByRole('link', { name: /api/ })).toHaveLength(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps the error of a filter while "Try again" runs, and not the list of the filter before', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, '?tab=jobs');
    apps.listJobPage.mockResolvedValue(jobPage(3, false));
    const user = userEvent.setup();
    await waitFor(() => expect(screen.getAllByRole('link', { name: /api/ })).toHaveLength(3));
    const error = new ScyllaError('nope', { code: 'PERMISSION_DENIED' });
    apps.listJobPage.mockRejectedValue(error);

    await user.click(screen.getByRole('radio', { name: /Failed/ }));
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText(error.userMessage())).toBeInTheDocument();
    const retry = within(alert).getByRole('button', { name: 'Try again' });
    let answer!: (value: unknown) => void;
    apps.listJobPage.mockReturnValueOnce(new Promise(resolve => (answer = resolve)));
    await user.click(retry);

    expect(screen.getByRole('alert')).toBe(alert);
    expect(retry).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByRole('link', { name: /api/ })).not.toBeInTheDocument();
    answer(jobPage(1, false));
    expect(await screen.findAllByRole('link', { name: /api/ })).toHaveLength(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps the jobs when "Show 10 more" fails, with the error in the place of the button', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, '?tab=jobs');
    apps.listJobPage.mockResolvedValue(jobPage(10, true));
    const user = userEvent.setup();
    await waitFor(() => expect(screen.getAllByRole('link', { name: /api/ })).toHaveLength(10));
    const more = screen.getByRole('button', { name: 'Show 10 more' });
    const list = screen.getAllByRole('link', { name: /api/ })[0].closest('ul');
    const error = new ScyllaError('nope', { code: 'INTERNAL' });
    apps.listJobPage.mockRejectedValue(error);

    await user.click(more);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('data-size', 'compact');
    expect(within(alert).getByText(error.userMessage())).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /api/ })).toHaveLength(10);
    expect(screen.getAllByRole('link', { name: /api/ })[0].closest('ul')).toBe(list);
    expect(leaves(more)).toBe(true);

    let answer!: (value: unknown) => void;
    apps.listJobPage.mockReturnValueOnce(new Promise(resolve => (answer = resolve)));
    await user.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(screen.getByRole('alert')).toBe(alert);
    expect(screen.getAllByRole('link', { name: /api/ })).toHaveLength(10);
    answer(jobPage(20, true));

    await waitFor(() => expect(screen.getAllByRole('link', { name: /api/ })).toHaveLength(20));
    expect(leaves(alert)).toBe(true);
    expect(await screen.findByRole('button', { name: 'Show 10 more' })).toBeEnabled();
  });

  it('unfolds the jobs that "Show 10 more" adds, and only them', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, '?tab=jobs');
    apps.listJobPage.mockResolvedValue(jobPage(10, true));
    const user = userEvent.setup();
    await waitFor(() => expect(screen.getAllByRole('link', { name: /api/ })).toHaveLength(10));
    apps.listJobPage.mockResolvedValue(jobPage(20, false));

    const more = screen.getByRole('button', { name: 'Show 10 more' });
    await user.click(more);
    await waitFor(() => expect(screen.getAllByRole('link', { name: /api/ })).toHaveLength(20));

    // `unfold` clips the row while it opens; `enter` only fades it.
    const animate = vi.mocked(Element.prototype.animate);
    const unfolded = screen
      .getAllByRole('link', { name: /api/ })
      .map(link => link.closest('li')!)
      .map(row =>
        animate.mock.calls.some(
          ([frames], call) =>
            animate.mock.contexts[call] === row && JSON.stringify(frames).includes('overflow'),
        ),
      );
    expect(unfolded).toEqual(Array.from({ length: 20 }, (_, index) => index >= 10));
  });

  it('closes the error in the time in which the jobs unfold, so the card moves one time', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, '?tab=jobs');
    apps.listJobPage.mockResolvedValue(jobPage(10, true));
    const user = userEvent.setup();
    await waitFor(() => expect(screen.getAllByRole('link', { name: /api/ })).toHaveLength(10));
    apps.listJobPage.mockRejectedValue(new ScyllaError('nope', { code: 'INTERNAL' }));
    await user.click(screen.getByRole('button', { name: 'Show 10 more' }));
    const alert = await screen.findByRole('alert');
    apps.listJobPage.mockResolvedValue(jobPage(20, true));
    const animate = vi.mocked(Element.prototype.animate);
    // Svelte plays the delay, then the motion: two animations to end for a part that comes.
    const endAnimations = () => {
      for (let index = 0; index < animate.mock.results.length; index++) {
        animate.mock.results[index].value.finish();
      }
    };
    endAnimations();
    animate.mockClear();

    await user.click(within(alert).getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getAllByRole('link', { name: /api/ })).toHaveLength(20));
    const added = screen.getAllByRole('link', { name: /api/ })[19].closest('li')!;
    const place = alert.parentElement!;
    endAnimations();

    const heightTime = (node: Element) =>
      Math.max(
        ...animate.mock.calls
          .filter(
            ([frames], call) =>
              animate.mock.contexts[call] === node && JSON.stringify(frames).includes('overflow'),
          )
          .map(([, options]) => Number((options as KeyframeAnimationOptions).duration)),
      );
    expect(heightTime(added)).toBeGreaterThan(0);
    expect(heightTime(place)).toBe(heightTime(added));
  });

  it('keeps no job of another filter when a filter fails after "Show 10 more"', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, '?tab=jobs');
    apps.listJobPage.mockResolvedValue(jobPage(10, true));
    const user = userEvent.setup();
    await waitFor(() => expect(screen.getAllByRole('link', { name: /api/ })).toHaveLength(10));
    apps.listJobPage.mockResolvedValue(jobPage(20, true));
    await user.click(screen.getByRole('button', { name: 'Show 10 more' }));
    await waitFor(() => expect(screen.getAllByRole('link', { name: /api/ })).toHaveLength(20));
    apps.listJobPage.mockRejectedValue(new Error('raw text'));

    await user.click(screen.getByRole('radio', { name: /Failed/ }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /api/ })).not.toBeInTheDocument();
  });

  it('puts the search of the jobs first in the card, with no "/" key', async () => {
    setUp(runner(), ALL, DEFAULT_KEYS, true, '?tab=jobs');
    const states = await screen.findByRole('group', { name: 'State of the jobs' });
    const search = screen.getByRole('searchbox', { name: 'Search the jobs' });

    expect(search.compareDocumentPosition(states) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The jobs are a card of a detail page: "/" belongs to the search fields of the page lists.
    expect(search).not.toHaveAttribute('aria-keyshortcuts');
    expect(search.closest('[data-slot="search-field"]')?.querySelector('kbd')).toBeNull();
  });
});

describe('the lists of the cards of a runner that do not load', () => {
  const cardOf = async (title: string) => {
    const heading = await screen.findByRole('heading', { level: 2, name: title });
    return heading.closest<HTMLElement>('[data-slot="card"]')!;
  };
  /** A call that waits for its answer. */
  const held = (call: ReturnType<typeof vi.fn>) => {
    let answer!: (value: unknown) => void;
    call.mockReturnValueOnce(new Promise(resolve => (answer = resolve)));
    return (value: unknown) => answer(value);
  };
  /** The lists of the cache whose last fetch failed. */
  const failedLists = () =>
    getQueryClient()
      .getQueryCache()
      .findAll({ queryKey: ['apps'], predicate: query => query.state.status === 'error' })
      .map(query => query.queryKey[1]);
  const refused = new ScyllaError('nope', { code: 'PERMISSION_DENIED' });
  const roles = [
    { actorId: runner().id, actorKind: 'app', displayName: '', handle: '', role: 'runner' },
  ];

  it('shows the error with a retry in "Recent jobs", then the jobs', async () => {
    beforeRender = () => apps.listJobPage.mockRejectedValue(refused);
    setUp();
    const card = await cardOf('Recent jobs');

    const alert = await within(card).findByRole('alert');
    expect(alert).toHaveAttribute('data-size', 'compact');
    expect(within(alert).getByText(refused.userMessage())).toBeInTheDocument();
    for (const bars of within(card).queryAllByRole('status', { name: 'Loading…' })) {
      expect(leaves(bars)).toBe(true);
    }
    expect(within(card).queryByText('No job yet.')).not.toBeInTheDocument();

    const answer = held(apps.listJobPage);
    const retry = within(alert).getByRole('button', { name: 'Try again' });
    await userEvent.click(retry);
    expect(within(card).getByRole('alert')).toBe(alert);
    expect(retry).toHaveAttribute('aria-disabled', 'true');
    vi.mocked(Element.prototype.animate).mockClear();
    answer({
      jobs: [
        {
          id: 'job-000001',
          pipelineId: 'pl-1',
          projectId: 'p-api',
          status: 'completed',
          createdAt: '2026-11-04T14:00:00.000Z',
        },
      ],
      more: false,
    });

    const job = await within(card).findByRole('link', { name: /api/ });
    expect(leaves(alert)).toBe(true);
    expect(entersWith(job)).toBe(true);
  });

  it('says nothing false about the jobs while they load, and after they failed', async () => {
    const answer = { fail: (_: unknown) => {} };
    beforeRender = () =>
      apps.listJobPage.mockReturnValueOnce(new Promise((_, reject) => (answer.fail = reject)));
    setUp();
    const now = within(await cardOf('Now'));
    const figures = async () =>
      within((await screen.findByText('Success rate')).closest<HTMLElement>('dl')!);

    // The runner says that 2 of its slots are busy: it does not wait for a job.
    expect(now.getByText('2 jobs running')).toBeInTheDocument();
    expect(now.queryByText(/Waiting for a job/)).not.toBeInTheDocument();
    expect((await figures()).queryByText('No run yet')).not.toBeInTheDocument();

    apps.listJobPage.mockRejectedValue(refused);
    answer.fail(refused);
    await within(await cardOf('Recent jobs')).findByRole('alert');

    expect(now.getByText('2 jobs running')).toBeInTheDocument();
    expect((await figures()).queryByText('No run yet')).not.toBeInTheDocument();
  });

  it('does not say "No run yet" on the Activity tab when the jobs did not load', async () => {
    onNovember4();
    beforeRender = () => apps.listJobPage.mockRejectedValue(refused);
    setUp(runner(), ALL, DEFAULT_KEYS, true, ACTIVITY);

    const figures = (await screen.findByText('Success rate')).closest<HTMLElement>('dl')!;
    await waitFor(() => expect(failedLists()).toContain('jobs'));

    expect(within(figures).queryByText('No run yet')).not.toBeInTheDocument();
  });

  it('names the jobs when their failure gives no reason', async () => {
    beforeRender = () => apps.listJobPage.mockRejectedValue(new Error('raw text'));
    setUp();

    const alert = await within(await cardOf('Recent jobs')).findByRole('alert');

    expect(within(alert).getByText("We couldn't load the jobs")).toBeInTheDocument();
    expect(alert).toHaveTextContent('Something went wrong. Try again in a moment.');
  });

  it.each([
    ['overview', 'Access and labels', ''],
    ['settings', 'Access', SETTINGS],
  ])('shows the error with a retry in the access card of the %s, then the access', async (_tab, title, search) => {
    beforeRender = () => access.listAccess.mockRejectedValue(new Error('raw text'));
    setUp(runner({ labels: ['gpu'] }), ALL, DEFAULT_KEYS, true, search);
    const card = await cardOf(title);

    const alert = await within(card).findByRole('alert');
    expect(alert).toHaveAttribute('data-size', 'compact');
    expect(within(alert).getByText("We couldn't load the access")).toBeInTheDocument();
    expect(alert).toHaveTextContent('Something went wrong. Try again in a moment.');
    for (const bar of card.querySelectorAll('[data-slot="skeleton"]')) {
      expect(leaves(bar)).toBe(true);
    }
    expect(within(card).queryByText('No access: this runner takes no job.')).not.toBeInTheDocument();
    // The access is not known: nothing to change.
    expect(within(card).queryByRole('button', { name: 'Change' })).not.toBeInTheDocument();
    // The labels come with the runner: they stay.
    if (!search) expect(within(card).getByText('gpu')).toBeInTheDocument();

    const answer = held(access.listAccess);
    access.listAccess.mockResolvedValue([]);
    const retry = within(alert).getByRole('button', { name: 'Try again' });
    await userEvent.click(retry);
    expect(within(card).getByRole('alert')).toBe(alert);
    expect(retry).toHaveAttribute('aria-disabled', 'true');
    vi.mocked(Element.prototype.animate).mockClear();
    answer(roles);

    const text = await within(card).findByText('All projects of acme');
    expect(leaves(alert)).toBe(true);
    expect(entersWith(text)).toBe(true);
  });

  it('gives the reason of a refused read of the access', async () => {
    beforeRender = () => access.listAccess.mockRejectedValue(refused);
    setUp();

    const alert = await within(await cardOf('Access and labels')).findByRole('alert');

    expect(within(alert).getByText(refused.userMessage())).toBeInTheDocument();
  });

  it('shows the error with a retry in the place of the figures, then the figures', async () => {
    onNovember4();
    beforeRender = () => apps.getRunnerStats.mockRejectedValue(refused);
    setUp();

    // The second one is in the card of the last 14 days.
    const [alert] = await screen.findAllByRole('alert');
    expect(within(alert).getByText(refused.userMessage())).toBeInTheDocument();
    for (const figure of screen.queryAllByText('Success rate')) expect(leaves(figure)).toBe(true);

    const answer = held(apps.getRunnerStats);
    const retry = within(alert).getByRole('button', { name: 'Try again' });
    await userEvent.click(retry);
    expect(screen.getAllByRole('alert')[0]).toBe(alert);
    expect(retry).toHaveAttribute('aria-disabled', 'true');
    answer({
      runnerId: runner().id,
      outcomes: outcomes(396, 16),
      medianMs: 192_000,
      p95Ms: 520_000,
      days: [],
    });

    expect(await screen.findByText('412')).toBeInTheDocument();
    expect(leaves(alert)).toBe(true);
  });

  it('says in the card of the last 14 days that they did not load, then shows them', async () => {
    onNovember4();
    beforeRender = () => apps.getRunnerStats.mockRejectedValue(refused);
    // A runner of more than a year: its figures and its days are two reads.
    setUp(runner({ createdAt: '2025-01-12T00:00:00.000Z' }));

    const card = (await screen.findByRole('heading', { name: 'Last 14 days' })).closest<HTMLElement>(
      '[data-slot="card"]',
    )!;
    expect(within(card).getByRole('alert')).toHaveTextContent("We couldn't load the figures");
    expect(within(card).queryByRole('img')).not.toBeInTheDocument();

    apps.getRunnerStats.mockResolvedValue({
      runnerId: runner().id,
      outcomes: outcomes(12, 0),
      medianMs: 192_000,
      p95Ms: 520_000,
      days: [{ day: '2026-11-04T00:00:00.000Z', outcomes: outcomes(12, 0) }],
    });
    await userEvent.click(within(card).getByRole('button', { name: 'Try again' }));

    expect(
      await within(card).findByRole('img', { name: '12 jobs in the last 14 days, by day' }),
    ).toBeVisible();
  });

  it('keeps the figures when their poll fails', async () => {
    onNovember4();
    setUp();
    const total = await screen.findByText('412');
    apps.getRunnerStats.mockRejectedValue(refused);

    await getQueryClient().refetchQueries({ queryKey: ['apps', 'stats'] });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('412')).toBe(total);
    expect(screen.getByRole('img', { name: '23 jobs in the last 14 days, by day' })).toBeVisible();
  });

  it('keeps the jobs and the access when a refresh fails', async () => {
    setUp();
    await within(await cardOf('Recent jobs')).findByRole('link', { name: /api/ });
    await within(await cardOf('Access and labels')).findByText('All projects of acme');
    apps.listJobPage.mockRejectedValue(refused);
    access.listAccess.mockRejectedValue(refused);

    await getQueryClient().refetchQueries({ queryKey: ['apps'] });

    expect(failedLists()).toEqual(expect.arrayContaining(['jobs', 'access']));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(within(await cardOf('Recent jobs')).getByRole('link', { name: /api/ })).toBeVisible();
    expect(screen.getByText('All projects of acme')).toBeInTheDocument();
  });

  it('shows no error to a user who may not read the jobs and the access', async () => {
    beforeRender = () => {
      apps.listJobPage.mockRejectedValue(refused);
      access.listAccess.mockRejectedValue(refused);
    };
    setUp(runner(), [Permission.READ_APP]);

    expect(await screen.findByRole('heading', { level: 2, name: 'Labels' })).toBeInTheDocument();

    expect(screen.queryByText('Recent jobs')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(apps.listJobPage).not.toHaveBeenCalled();
    expect(access.listAccess).not.toHaveBeenCalled();
  });
});
