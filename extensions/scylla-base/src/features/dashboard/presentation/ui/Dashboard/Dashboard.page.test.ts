import { tick } from 'svelte';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { onlineManager } from '@tanstack/query-core';
import { SvelteMap } from 'svelte/reactivity';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { setAppNavigator, contextStore } from '@platform/context';
import { currentPathname, holdsLeave, openFormAt } from '@scylla/core-sdk';
import { keepFocusInPage } from '@scylla/ui';
import { expectNoLayoutShift } from '@test/layout.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { findFloating, focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type {
  DashboardChange,
  DashboardDraft,
  DashboardLayoutRepository,
  StoredDashboard,
} from '@base/features/dashboard/domain/repository/dashboard-layout.repository.ts';
import { LocalDashboardPreferences } from '@base/features/dashboard/infrastructure/local-dashboard-preferences.ts';
import { dashboardEditor } from '@base/features/dashboard/presentation/ui/dashboard-editor.state.svelte.ts';
import { dashboardView } from '@base/features/dashboard/presentation/ui/dashboard-view.state.svelte.ts';
import DashboardPage from './Dashboard.page.svelte';
import DashboardRoutes from './__test__/DashboardRoutes.fixture.svelte';
import DashboardWithPanel from './__test__/DashboardWithPanel.fixture.svelte';
import { createTestRoute } from './__test__/test-route.fixture.svelte.ts';

Element.prototype.getAnimations ??= () => [];

const figures = (outcomes: { completed: number; failed: number; cancelled: number; orphaned: number }) => ({
  created: outcomes.completed + outcomes.failed + outcomes.cancelled + outcomes.orphaned,
  outcomes,
  p50Duration: 190,
  p95Duration: 525,
  p50Queue: null,
  p95Queue: null,
  runTime: 0,
});

const stats = () => ({
  totals: figures({ completed: 8, failed: 1, cancelled: 2, orphaned: 0 }),
  previous: figures({ completed: 3, failed: 1, cancelled: 0, orphaned: 0 }),
  buckets: [],
  groups: [],
  timeZone: 'Asia/Kolkata',
});

const summary = (overrides: Record<string, unknown> = {}) => ({
  id: 'pipeline-1',
  name: 'deploy-web',
  projectId: 'project-1',
  projectName: 'Acme project',
  recent: [{ id: 'job-0000failed', status: 'failed', branch: 'main', createdAt: '2026-01-01T00:00:00.000Z', finishedAt: '2026-01-01T00:05:00.000Z' }],
  completed: 0,
  failed: 1,
  medianDuration: 300,
  health: 'red',
  live: null,
  triggerKinds: ['push'],
  nextFire: null,
  ...overrides,
});

let getStats: ReturnType<typeof vi.fn>;
let getNewest: ReturnType<typeof vi.fn>;
let getSummaries: ReturnType<typeof vi.fn>;
let getWorkspaces: ReturnType<typeof vi.fn>;
let getProjects: ReturnType<typeof vi.fn>;
let stored: Map<string, string>;
let server: MemoryDashboards;
let listAttention: ReturnType<typeof vi.fn>;

const attentionItem = (overrides: Record<string, unknown> = {}) => ({
  kind: 'job-failed',
  at: '2026-01-01T00:05:00.000Z',
  isNew: true,
  count: 1,
  projectId: 'project-1',
  projectName: 'Acme project',
  pipelineId: 'pipeline-1',
  pipelineName: 'deploy-web',
  job: { id: 'job-0000failed', error: 'push-image: denied', branch: 'main', runnerName: '', nodeId: 'push', nodeError: '' },
  ...overrides,
});

/** DashboardService in memory: a stale version gives `ABORTED`, as the server does. */
class MemoryDashboards implements DashboardLayoutRepository {
  dashboards: StoredDashboard[] = [];

  list() {
    return Promise.resolve(this.dashboards.map(dashboard => ({ ...dashboard })));
  }

  create(_workspaceId: string, draft: DashboardDraft) {
    const dashboard = { id: `dashboard-${this.dashboards.length + 1}`, version: 1, teamDefault: false, ...draft };
    this.dashboards.push(dashboard);
    return Promise.resolve({ ...dashboard });
  }

  update(change: DashboardChange) {
    const index = this.dashboards.findIndex(dashboard => dashboard.id === change.id);
    const current = this.dashboards[index];
    if (!current) return Promise.reject(new ScyllaError('gone', { code: 'NOT_FOUND' }));
    if (current.version !== change.version) return Promise.reject(new ScyllaError('changed', { code: 'ABORTED' }));
    const { id: _id, version: _version, ...fields } = change;
    const next = { ...current, ...fields, version: current.version + 1 };
    this.dashboards[index] = next;
    return Promise.resolve({ ...next });
  }

  remove(id: string) {
    this.dashboards = this.dashboards.filter(dashboard => dashboard.id !== id);
    return Promise.resolve();
  }

  setTeamDefault(_workspaceId: string, id: string) {
    this.dashboards = this.dashboards.map(dashboard => ({ ...dashboard, teamDefault: dashboard.id === id }));
    return Promise.resolve({ ...this.dashboards.find(dashboard => dashboard.id === id)! });
  }
}
let navigate: ReturnType<typeof installTestNavigator>['navigate'];
let cache: ReturnType<typeof withQueryClient>;
let restoreRegistry: () => void;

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

beforeEach(() => {
  getStats = vi.fn().mockResolvedValue(stats());
  getNewest = vi.fn().mockResolvedValue([]);
  getSummaries = vi.fn().mockResolvedValue({ items: [summary()], total: 1, green: 0 });
  getWorkspaces = vi.fn().mockResolvedValue([
    { id: 'org-1', name: 'Acme', slug: 'acme', personalTokensEnabled: true, timeZone: 'Asia/Kolkata' },
  ]);

  getProjects = vi.fn().mockResolvedValue({ items: [{ id: 'project-1', workspaceId: 'org-1', name: 'Acme project' }] });

  stored = new Map();
  const storage = {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  };
  server = new MemoryDashboards();
  listAttention = vi.fn().mockResolvedValue({
    items: [attentionItem()],
    openCount: 1,
    newCount: 1,
    counts: [{ kind: 'job-failed', open: 1 }],
  });

  cache = withQueryClient();
  restoreRegistry = withRegistry({
    dashboard: {
      dashboardLayoutRepository: server,
      dashboardPreferences: new LocalDashboardPreferences(() => storage),
      attentionRepository: { list: listAttention },
      schedulesRepository: { list: vi.fn().mockResolvedValue({ triggers: [], fires: [] }) },
      activityRepository: { list: vi.fn().mockResolvedValue({ events: [], sinceCount: 0 }) },
      deliveryStatsRepository: {
        lastDay: vi.fn().mockResolvedValue({ delivered: 0, failed: 0, connections: [], triggers: [], hours: [] }),
      },
      slotUsageRepository: {
        lastDay: vi.fn().mockResolvedValue({ capacity: 0, average: 0, peak: 0, buckets: [] }),
      },
    },
    pipeline: {
      pipelineRepository: { getSummaries },
    },
    jobs: {
      jobsRepository: {
        getStats,
        getNewestByWorkspaceId: getNewest,
      },
    },
    workspace: { workspaceRepository: { getMine: getWorkspaces } },
    project: { projectRepository: { getByWorkspaceId: getProjects } },
    user: { userRepository: { getMe: vi.fn().mockResolvedValue({ id: 'user-1', username: 'marie' }) } },
  });

  navigate = installTestNavigator().navigate;
  contextStore.setState({
    workspace: { id: 'org-1', name: 'Acme', slug: null },
    project: { id: null, name: null },
  });
  grant([
    Permission.LIST_PIPELINES_BY_WORKSPACE,
    Permission.LIST_JOBS_BY_WORKSPACE,
  ]);
});

afterEach(() => {
  cache.restore();
  restoreRegistry();
  setAppNavigator(null);
  permissionsStore.setState({ permissions: null });
  dashboardView.setProject(null);
  dashboardEditor.stop();
  dashboardView.closeAdd();
  dashboardView.setCreating(false);
});

describe('DashboardPage', () => {
  it('has no page header: the widgets start at the top', async () => {
    render(DashboardPage);

    expect(await screen.findByRole('region', { name: 'Success rate' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toHaveClass('sr-only');
  });

  it('shows the success rate of the period with its parts', async () => {
    render(DashboardPage);

    const widget = await screen.findByRole('region', { name: 'Success rate' });
    expect(widget).toHaveAttribute('data-size', 's');
    expect(widget.closest('[data-slot="widget-grid"]')).not.toBeNull();
    expect(await within(widget).findByText('89%')).toBeInTheDocument();
    expect(within(widget).getByText('14 days')).toBeInTheDocument();
  });

  it('counts what needs the user in the sentence', async () => {
    render(DashboardPage);

    expect(await screen.findByText('1 thing')).toBeInTheDocument();
    expect(screen.getByText('needs you.', { exact: false })).toBeInTheDocument();
  });

  it('lists a red pipeline in Needs you and in Pipelines', async () => {
    render(DashboardPage);

    const needsYou = await screen.findByRole('region', { name: 'Needs you' });
    expect(await within(needsYou).findByText('deploy-web')).toBeInTheDocument();

    const pipelines = screen.getByRole('region', { name: 'Pipelines' });
    expect(await within(pipelines).findByText('0 of 1 green')).toBeInTheDocument();
  });

  it('opens the page of a pipeline, a job or an item with a real link, and names its project first', async () => {
    const user = userEvent.setup();
    render(DashboardPage);

    const job = '/acme/projects/project-1/pipelines/pipeline-1/jobs/job-0000failed';
    const pipelines = await screen.findByRole('region', { name: 'Pipelines' });
    const name = await within(pipelines).findByRole('link', { name: /^deploy-web/ });
    expect(name).toHaveAttribute('href', '/acme/projects/project-1/pipelines/pipeline-1/jobs');
    expect(name).toHaveAttribute('data-hint', 'Open the jobs of this pipeline');
    expect(within(pipelines).getByRole('link', { name: /^Job 00failed/ })).toHaveAttribute('href', job);

    const needsYou = screen.getByRole('region', { name: 'Needs you' });
    expect(await within(needsYou).findByRole('link', { name: /^deploy-web/ })).toHaveAttribute('href', job);

    const followed = (event: MouseEvent) => event.preventDefault();
    window.addEventListener('click', followed);
    try {
      await user.click(name);
    } finally {
      window.removeEventListener('click', followed);
    }
    expect(contextStore.getState().project).toEqual({ id: 'project-1', name: 'Acme project' });
    expect(contextStore.getState().pipeline).toEqual({ id: 'pipeline-1', name: 'deploy-web' });
  });

  it('asks the live jobs with no period, and the job ends of the period', async () => {
    render(DashboardPage);

    await vi.waitFor(() => expect(getNewest.mock.calls.length).toBeGreaterThanOrEqual(3));
    expect(getNewest).toHaveBeenCalledWith(
      expect.objectContaining({ statuses: ['running', 'pending', 'awaiting_approval'] }),
    );
    expect(getNewest).not.toHaveBeenCalledWith(
      expect.objectContaining({ statuses: ['running', 'pending', 'awaiting_approval'], createdAfter: expect.any(Date) }),
    );
    expect(getNewest).toHaveBeenCalledWith(
      expect.objectContaining({
        statuses: ['completed', 'failed', 'cancelled', 'orphaned'],
        createdAfter: expect.any(Date),
      }),
    );
  });

  it('locks the widgets of the jobs for a user who cannot read them', async () => {
    grant([Permission.LIST_PIPELINES_BY_WORKSPACE]);
    render(DashboardPage);

    const widget = await screen.findByRole('region', { name: 'Success rate' });
    expect(within(widget).getByText('It needs Jobs · View. Ask a workspace admin.')).toBeInTheDocument();
    expect(getStats).not.toHaveBeenCalled();
  });

  it('asks for no figure, no pipeline and no run for a reader of the workspace', async () => {
    grant([]);
    render(DashboardPage);

    expect(await screen.findByRole('region', { name: 'Success rate' })).toBeInTheDocument();
    expect(getStats).not.toHaveBeenCalled();
    expect(getSummaries).not.toHaveBeenCalled();
    expect(getNewest).not.toHaveBeenCalled();
  });

  it('asks the figures of one project when the scope is a project', async () => {
    dashboardView.setProject('project-1');
    render(DashboardPage);

    await vi.waitFor(() =>
      expect(getStats).toHaveBeenLastCalledWith(expect.objectContaining({ projectIds: ['project-1'] })),
    );
  });
});

describe('Needs you', () => {
  it('shows each kind of open item of the server, with the open and new counts', async () => {
    listAttention.mockResolvedValue({
      items: [
        attentionItem(),
        attentionItem({
          kind: 'fire-missed',
          isNew: false,
          count: 3,
          pipelineName: 'nightly-backup',
          job: undefined,
          fire: { id: 'fire-1', triggerId: 'trigger-1', triggerName: 'nightly', schedule: '0 2 * * *', error: '' },
        }),
        attentionItem({
          kind: 'runner-offline',
          projectId: '',
          projectName: '',
          pipelineId: '',
          pipelineName: '',
          job: undefined,
          runner: { id: 'runner-1', name: 'runner-us-1', lastSeenAt: '2026-01-01T00:00:00.000Z' },
        }),
      ],
      openCount: 5,
      newCount: 1,
      counts: [],
    });
    render(DashboardPage);

    const widget = await screen.findByRole('region', { name: 'Needs you' });
    expect((await within(widget).findAllByText('1 new')).length).toBeGreaterThan(0);
    expect(within(widget).getByText('5')).toBeInTheDocument();
    expect(within(widget).getByText('push-image: denied')).toBeInTheDocument();
    expect(within(widget).getByText('nightly-backup')).toBeInTheDocument();
    expect(within(widget).getByText('time missed')).toBeInTheDocument();
    expect(within(widget).getByText('The trigger nightly made no job.')).toBeInTheDocument();
    expect(within(widget).getByText('runner-us-1')).toBeInTheDocument();
    expect(within(widget).getByText('The runner is not connected.')).toBeInTheDocument();
    expect(screen.getByText('5 things')).toBeInTheDocument();
  });

  it('asks the items of the scope, since the last visit', async () => {
    stored.set('dashboards-visit:org-1', '2026-01-01T00:00:00.000Z');
    dashboardView.setProject('project-1');
    render(DashboardPage);

    await vi.waitFor(() =>
      expect(listAttention).toHaveBeenCalledWith(
        expect.objectContaining({ workspaceId: 'org-1', projectIds: ['project-1'] }),
      ),
    );
  });
});

describe('DashboardPanel', () => {
  const panel = () => within(document.querySelector('[data-slot="dashboard-panel"]') as HTMLElement);

  it('says which time zone the times use', async () => {
    render(DashboardWithPanel);

    expect(await screen.findByText('Times in Asia/Kolkata (UTC+5:30)')).toBeInTheDocument();
  });

  it('offers the period, the last 14 days first, and asks again for another period', async () => {
    const user = userEvent.setup();
    render(DashboardWithPanel);

    expect(await panel().findByRole('radio', { name: '14\u00a0d' })).toHaveAttribute('aria-checked', 'true');
    await vi.waitFor(() => expect(getStats).toHaveBeenCalled());

    await user.click(panel().getByRole('radio', { name: '24\u00a0h' }));

    await vi.waitFor(() =>
      expect(getStats).toHaveBeenLastCalledWith(expect.objectContaining({ bucket: 'hour' })),
    );
    expect(navigate).toHaveBeenLastCalledWith('/?period=24h', { replace: true });
    expect(panel().getByRole('radio', { name: '24\u00a0h' })).toHaveAttribute('aria-checked', 'true');
  });

  it('lists the dashboard with its Default mark, and the scope', async () => {
    render(DashboardWithPanel);

    expect(await panel().findByText('Ops overview')).toBeInTheDocument();
    expect(panel().getByText('Default')).toBeInTheDocument();
    expect(panel().getByRole('combobox', { name: 'Scope' })).toHaveTextContent('All projects');
  });

  it('has one title on the line of the top bar, which the edit mode renames and does not move', async () => {
    const user = userEvent.setup();
    render(DashboardWithPanel);
    await panel().findByText('Ops overview');

    const title = panel().getByRole('heading', { level: 2 });
    expect(title).toHaveTextContent('Dashboard');
    const row = title.parentElement?.parentElement;
    expect(row).toHaveClass('flex', 'h-17', 'shrink-0', 'items-center', 'px-4');
    const dashboardPanel = document.querySelector('[data-slot="dashboard-panel"]') ?? undefined;

    await expectNoLayoutShift(
      () => user.click(panel().getByRole('button', { name: 'Edit dashboard' })),
      [title],
      { within: dashboardPanel, checkContent: false },
    );

    expect(panel().getByRole('heading', { level: 2 })).toBe(title);
    expect(title).toHaveTextContent('Edit dashboard');
    await vi.waitFor(() => expect(server.dashboards).toHaveLength(1));
    const name = await panel().findByText(server.dashboards[0].name);
    expect(name).toHaveClass('absolute', 'top-full', 'truncate');
    expect(panel().getAllByRole('heading', { level: 2 })).toHaveLength(1);
  });

  it('glows at the end of its scroll area, like the other second sidebars', async () => {
    render(DashboardWithPanel);

    await panel().findByText('Ops overview');
    const scroller = document.querySelector('[data-slot="dashboard-panel"] .overflow-y-auto');
    expect(scroller).toHaveClass('overscroll-glow', 'overscroll-glow-sidebar');
  });
});

describe('The edit mode', () => {
  const panel = () => within(document.querySelector('[data-slot="dashboard-panel"]') as HTMLElement);
  const storedSet = () => ({ dashboards: server.dashboards });
  const firstWidgets = () => server.dashboards[0]?.widgets.length;

  it('removes a widget in a draft, and stores the layout on Save layout', async () => {
    const user = userEvent.setup();
    render(DashboardWithPanel);

    await user.click(await panel().findByRole('button', { name: 'Edit dashboard' }));
    await user.click(screen.getByRole('button', { name: 'Remove Success rate' }));

    expect(screen.queryByRole('region', { name: 'Success rate' })).not.toBeInTheDocument();
    expect(screen.getByText('1 change · not saved')).toBeInTheDocument();
    expect(firstWidgets()).toBe(12);

    await user.click(panel().getByRole('button', { name: 'Save layout' }));

    await vi.waitFor(() => expect(storedSet()?.dashboards[0].widgets).toHaveLength(11));
    expect(storedSet()?.dashboards[0].widgets.some(widget => widget.data === 'success-rate')).toBe(false);
    expect(panel().getByRole('button', { name: 'Edit dashboard' })).toBeInTheDocument();
  });

  it('gives the focus to "Add a widget" when the button of an empty dashboard starts the edit mode', async () => {
    const stop = keepFocusInPage(document);
    server.dashboards = [
      { id: 'dashboard-1', version: 1, teamDefault: false, name: 'Empty', widgets: [] },
    ] as unknown as StoredDashboard[];
    const user = userEvent.setup();
    render(DashboardPage);

    const heading = await screen.findByRole('heading', { name: 'This dashboard has no widget yet' });
    const edit = within(heading.parentElement?.parentElement as HTMLElement).getByRole('button', {
      name: 'Edit dashboard',
    });
    edit.focus();
    await user.keyboard('{Enter}');

    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Add a widget, or drop one here' })).toHaveFocus(),
    );
    stop();
  });

  it.each(['Cancel', 'Apply', 'Remove'])('closes the drawer of a widget with its content and its exit animation: %s', async action => {
    const user = userEvent.setup();
    render(DashboardWithPanel);
    await user.click(await panel().findByRole('button', { name: 'Edit dashboard' }));
    await user.click(screen.getByRole('button', { name: 'Success rate', pressed: false }));
    await user.click(screen.getByRole('button', { name: 'Data' }));
    const drawer = await screen.findByRole('dialog', { name: 'Success rate' });
    const text = drawer.textContent;

    await user.click(within(drawer).getByRole('button', { name: action }));

    // A drawer that leaves with no animation is still `open` when it goes.
    expect(drawer).toHaveAttribute('data-state', 'closed');
    expect(drawer.textContent).toBe(text);
    await vi.waitFor(() => expect(drawer).not.toBeInTheDocument());
  });

  it('keeps the widgets in their place when the edit mode starts', async () => {
    const user = userEvent.setup();
    render(DashboardWithPanel);
    await screen.findByRole('region', { name: 'Success rate' });
    const grid = document.querySelector('[data-slot="widget-grid"]') as HTMLElement;

    // The handles of the edit mode come over the widgets: the grid does not move down.
    await expectNoLayoutShift(
      () => user.click(panel().getByRole('button', { name: 'Edit dashboard' })),
      grid,
      { within: grid.parentElement?.parentElement ?? undefined, checkContent: false },
    );
  });

  it('drops the draft on Cancel, and Undo takes back one change', async () => {
    const user = userEvent.setup();
    render(DashboardWithPanel);

    await user.click(await panel().findByRole('button', { name: 'Edit dashboard' }));
    await user.click(screen.getByRole('button', { name: 'Remove Success rate' }));
    await user.click(panel().getByRole('button', { name: 'Undo the last change' }));
    expect(screen.getByRole('region', { name: 'Success rate' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove Pipelines' }));
    await user.click(panel().getByRole('button', { name: 'Cancel' }));

    expect(screen.getByRole('region', { name: 'Pipelines' })).toBeInTheDocument();
    expect(firstWidgets()).toBe(12);
  });

  it('changes the size of the selected widget from its toolbar', async () => {
    const user = userEvent.setup();
    render(DashboardWithPanel);

    await user.click(await panel().findByRole('button', { name: 'Edit dashboard' }));
    await user.click(screen.getByRole('button', { name: 'Last 24 hours', pressed: false }));
    const timelineSizes = screen.getByRole('radiogroup', { name: 'Size of Last 24 hours' });
    expect(within(timelineSizes).getByRole('radio', { name: /^XS, This/ })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Success rate', pressed: false }));
    const sizes = screen.getByRole('radiogroup', { name: 'Size of Success rate' });
    expect(within(sizes).getByRole('radio', { name: 'L' })).toBeEnabled();
    await user.click(within(sizes).getByRole('radio', { name: 'XS' }));

    expect(screen.getByRole('region', { name: 'Success rate' })).toHaveAttribute('data-size', 'xs');
  });

  it('adds a widget of a kind from the palette', async () => {
    const user = userEvent.setup();
    render(DashboardWithPanel);

    await user.click(await panel().findByRole('button', { name: 'Edit dashboard' }));
    await user.click(screen.getByRole('button', { name: 'Remove Pipelines' }));
    await user.click(panel().getByRole('button', { name: 'Health' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Add widget' }));

    expect(await screen.findByRole('region', { name: 'Pipelines' })).toBeInTheDocument();
    expect(screen.getByText('2 changes · not saved')).toBeInTheDocument();
  });

  it('narrows the palette with its search, and the button of the field clears it', async () => {
    const user = userEvent.setup();
    render(DashboardWithPanel);
    await user.click(await panel().findByRole('button', { name: 'Edit dashboard' }));

    await user.type(panel().getByRole('searchbox', { name: 'Search widgets…' }), 'ratio');
    expect(panel().getByRole('button', { name: 'Ratio' })).toBeInTheDocument();
    expect(panel().queryByRole('button', { name: 'Health' })).not.toBeInTheDocument();

    await user.click(panel().getByRole('button', { name: 'Clear search' }));

    expect(panel().getByRole('button', { name: 'Health' })).toBeInTheDocument();
  });

  it('clears the search of "Add a widget" on Escape, then closes on the next Escape', async () => {
    const user = userEvent.setup();
    render(DashboardWithPanel);
    await user.click(await panel().findByRole('button', { name: 'Edit dashboard' }));
    await user.click(panel().getByRole('button', { name: 'Health' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add a widget' });
    await focusSettled();
    const search = within(dialog).getByRole('searchbox', { name: 'Search kinds or data…' });
    await user.type(search, 'ratio');
    expect(within(dialog).queryByRole('button', { name: /^Health/ })).not.toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(search).toHaveValue('');
    expect(within(dialog).getByRole('button', { name: /^Health/ })).toBeInTheDocument();
    expect(dialog).toHaveAttribute('data-state', 'open');
    await user.keyboard('{Escape}');
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('closes "Add a widget" with a marked Back, and opens it again on the next kind', async () => {
    const user = userEvent.setup();
    render(DashboardWithPanel);

    await user.click(await panel().findByRole('button', { name: 'Edit dashboard' }));
    await user.click(panel().getByRole('button', { name: 'Health' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add a widget' });
    expect(dialog).toHaveAttribute('data-size', '4xl');
    expect(within(dialog).getByRole('button', { name: /^Health/ })).toHaveAttribute('aria-pressed', 'true');
    const back = within(dialog).getByRole('button', { name: 'Back' });
    expect(back).toHaveAttribute('data-dialog-dismiss');
    expect(back).toHaveAttribute('data-variant', 'outline');

    await user.click(back);
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(panel().getByRole('button', { name: 'Ratio' }));

    const again = await screen.findByRole('dialog', { name: 'Add a widget' });
    expect(within(again).getByRole('button', { name: /^Ratio/ })).toHaveAttribute('aria-pressed', 'true');
    expect(within(again).getByRole('button', { name: /^Health/ })).toHaveAttribute('aria-pressed', 'false');
  });

  it('gives "Add a widget" the header and the footer of each dialog, for a phone too', async () => {
    const user = userEvent.setup();
    render(DashboardWithPanel);

    await user.click(await panel().findByRole('button', { name: 'Edit dashboard' }));
    await user.click(panel().getByRole('button', { name: 'Health' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add a widget' });

    const header = dialog.querySelector<HTMLElement>('[data-slot="dialog-header"]');
    expect(header).toContainElement(within(dialog).getByRole('heading', { name: 'Add a widget' }));
    // The shared footer stacks the buttons and centers the note on a phone.
    const footer = dialog.querySelector<HTMLElement>('[data-slot="dialog-footer"]')!;
    expect(within(footer).getByText(/^It goes in the first free spot/)).toHaveAttribute(
      'data-slot',
      'dialog-footer-note',
    );
    expect(within(footer).getAllByRole('button').map(button => button.textContent?.trim())).toEqual([
      'Back',
      'Add widget',
    ]);
    // Below 768 px the panes have 12 px of side padding: the footer has the same inset.
    expect(footer).toHaveClass('px-3', 'md:px-6');
  });

  it('repeats "New dashboard" as a "+" on the title of the list of dashboards', async () => {
    const user = userEvent.setup();
    render(DashboardWithPanel);

    const buttons = await panel().findAllByRole('button', { name: 'New dashboard' });
    expect(buttons).toHaveLength(2);
    await user.click(buttons[0]);

    expect(await screen.findByLabelText('Name')).toBeInTheDocument();
  });

  it('creates a dashboard from a template, and opens it in the edit mode', async () => {
    const user = userEvent.setup();
    render(DashboardWithPanel);

    const buttons = await panel().findAllByRole('button', { name: 'New dashboard' });
    await user.click(buttons[buttons.length - 1]);
    await user.type(await screen.findByLabelText('Name'), 'Release day');
    await user.click(await findFloating('button', 'Create dashboard'));

    await vi.waitFor(() => expect(storedSet()?.dashboards.map(item => item.name)).toEqual(['Ops overview', 'Release day']));
    expect(storedSet()?.dashboards[1].widgets.map(widget => widget.data)).toEqual([
      'summary',
      'last-24-hours',
      'needs-you',
      'activity',
    ]);
    expect(panel().getByRole('button', { name: 'Save layout' })).toBeInTheDocument();
  });

  describe('a change of route, which mounts the page again', () => {
    let route: { pathname: string; params: { dashboardId?: string } };

    /** The two routes of the page: the default dashboard, and the one of the id in the path. */
    const goTo = (path: string) => {
      const [, id] = path.split('/dashboards/');
      route.pathname = path;
      if (id) route.params.dashboardId = id;
      else delete route.params.dashboardId;
    };

    const openAt = (path: string) => {
      route = { pathname: '', params: {} };
      goTo(path);
      navigate = installTestNavigator({
        pathname: () => route.pathname,
        params: route.params,
      }).navigate;
      return render(DashboardWithPanel);
    };

    const seed = async () => {
      const draft = { widgets: [], visibility: 'private' as const };
      await server.create('org-1', { ...draft, name: 'One' });
      await server.create('org-1', { ...draft, name: 'Two' });
    };

    const createOne = async (asDefault: boolean) => {
      const user = userEvent.setup();
      const buttons = await panel().findAllByRole('button', { name: 'New dashboard' });
      await user.click(buttons[0]);
      await user.type(await screen.findByLabelText('Name'), 'Release day');
      if (asDefault) await user.click(screen.getByText('Make it my default dashboard'));
      await user.click(await findFloating('button', 'Create dashboard'));
      await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
      return navigate.mock.calls.at(-1)![0];
    };

    it.each([
      ['the default dashboard', '/acme/dashboard', false, '/acme/dashboards/dashboard-3'],
      ['another dashboard', '/acme/dashboards/dashboard-2', false, '/acme/dashboards/dashboard-3'],
      ['another dashboard, as the default', '/acme/dashboards/dashboard-2', true, '/acme/dashboard'],
    ])('keeps the edit mode of a dashboard created from %s', async (_name, from, asDefault, to) => {
      await seed();
      const { unmount } = openAt(from);
      expect(await createOne(asDefault)).toBe(to);

      goTo(to);
      unmount();
      render(DashboardWithPanel);

      expect(await panel().findByRole('button', { name: 'Save layout' })).toBeInTheDocument();
    });

    describe('with reduced motion, when the old page goes with the change of the URL', () => {
      const openRoutes = (path: string, search = '') => {
        const address = createTestRoute(path);
        navigate = installTestNavigator({
          pathname: () => address.pathname,
          search,
          params: {
            get dashboardId() {
              return address.pathname.split('/dashboards/')[1];
            },
          },
        }).navigate;
        render(DashboardRoutes);
        return address.go;
      };

      it.each([
        ['/acme/dashboard', false],
        ['/acme/dashboards/dashboard-2', false],
        ['/acme/dashboards/dashboard-2', true],
      ])('keeps the edit mode of a dashboard created from %s', async (from, asDefault) => {
        await seed();
        const follow = openRoutes(from);

        follow(await createOne(asDefault));

        expect(await panel().findByRole('button', { name: 'Save layout' })).toBeInTheDocument();
      });

      it('opens the form with `?newDashboard`, then the new dashboard in edit mode', async () => {
        await seed();
        const follow = openRoutes('/acme/dashboard', '?newDashboard');

        await userEvent.type(await screen.findByLabelText('Name'), 'Release day');
        expect(navigate).toHaveBeenCalledWith('/acme/dashboard', { replace: true });
        await userEvent.click(await findFloating('button', 'Create dashboard'));
        await vi.waitFor(() => expect(navigate).toHaveBeenCalledTimes(2));
        follow(navigate.mock.calls.at(-1)![0]);

        expect(await panel().findByRole('button', { name: 'Save layout' })).toBeInTheDocument();
      });

      it('ends the draft on another page', async () => {
        await seed();
        const follow = openRoutes('/acme/dashboards/dashboard-1');
        await userEvent.click(await panel().findByRole('button', { name: 'Edit dashboard' }));

        follow('/acme/dashboards/dashboard-2');

        await vi.waitFor(() => expect(dashboardEditor.active).toBe(false));
      });
    });

    it.each(['/acme/jobs', '/acme/dashboards/dashboard-2'])('ends the draft at %s', async path => {
      await seed();
      const { unmount } = openAt('/acme/dashboards/dashboard-1');
      await userEvent.click(await panel().findByRole('button', { name: 'Edit dashboard' }));
      expect(dashboardEditor.active).toBe(true);

      goTo(path);
      unmount();

      await vi.waitFor(() => expect(dashboardEditor.active).toBe(false));
    });
  });

  /** Opens the page with one change in its draft. `go` is a navigation: it changes the address. */
  const openDraft = async (path: string, to: string) => {
    const address = new SvelteMap([['path', path]]);
    installTestNavigator({
      pathname: () => address.get('path')!,
      params: {
        get dashboardId() {
          return address.get('path')!.split('/dashboards/')[1];
        },
      },
    });
    const page = render(DashboardWithPanel);
    await userEvent.click(await panel().findByRole('button', { name: 'Edit dashboard' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove Success rate' }));
    return { ...page, go: vi.fn(() => void address.set('path', to)) };
  };
  const discardAndLeave = async () =>
    userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard and leave' }),
    );

  it('keeps the draft when the answer of the server refuses what the person left for', async () => {
    await openDraft('/acme/dashboard', '/acme/dashboard');
    // "Accept" of an invitation: the page goes away only after a good answer.
    const accept = vi.fn().mockRejectedValue(new ScyllaError('no', { code: 'FAILED_PRECONDITION' }));
    expect(holdsLeave(() => void accept().catch(() => undefined))).toBe(true);

    await discardAndLeave();

    await vi.waitFor(() => expect(accept).toHaveBeenCalledOnce());
    await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(panel().getByText('1 change · not saved')).toBeInTheDocument();
    // The next leave asks again.
    expect(holdsLeave(vi.fn())).toBe(true);
  });

  it.each([
    ['another page', '/acme/dashboard', '/acme/jobs'],
    ['another dashboard, on the same page', '/acme/dashboards/dashboard-1', '/acme/dashboards/dashboard-2'],
    ['the same dashboard, at its other address', '/acme/dashboard', '/acme/dashboards/dashboard-1'],
  ])('drops the draft when the person leaves for %s', async (_name, from, to) => {
    const { go } = await openDraft(from, to);
    expect(holdsLeave(go)).toBe(true);

    await discardAndLeave();

    expect(go).toHaveBeenCalledOnce();
    expect(dashboardEditor.active).toBe(false);
    expect(holdsLeave(vi.fn())).toBe(false);
  });

  it('asks before it leaves a layout with unsaved changes: Stay keeps the draft', async () => {
    const user = userEvent.setup();
    const { go } = await openDraft('/acme/dashboard', '/acme/jobs');

    expect(holdsLeave(go)).toBe(true);

    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Leave with unsaved changes?')).toBeInTheDocument();
    expect(go).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: 'Stay' }));
    await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(panel().getByText('1 change · not saved')).toBeInTheDocument();

    expect(holdsLeave(go)).toBe(true);
    await discardAndLeave();
    expect(go).toHaveBeenCalledOnce();
    expect(firstWidgets()).toBe(12);
    expect(holdsLeave(vi.fn())).toBe(false);
  });

  it('drops the draft when the active workspace changes with no question, as after its delete', async () => {
    const user = userEvent.setup();
    render(DashboardWithPanel);
    await user.click(await panel().findByRole('button', { name: 'Edit dashboard' }));
    await user.click(screen.getByRole('button', { name: 'Remove Success rate' }));

    contextStore.getState().setWorkspace('org-2', 'Globex', 'globex');

    await vi.waitFor(() => expect(dashboardEditor.active).toBe(false));
    expect(await panel().findByRole('button', { name: 'Edit dashboard' })).toBeInTheDocument();
  });

  it('asks before "New dashboard" of the search bar replaces a draft with changes', async () => {
    const user = userEvent.setup();
    render(DashboardWithPanel);
    await user.click(await panel().findByRole('button', { name: 'Edit dashboard' }));
    await user.click(screen.getByRole('button', { name: 'Remove Success rate' }));

    openFormAt(`${currentPathname()}?newDashboard`);
    const dialog = await screen.findByRole('alertdialog', { name: 'Leave with unsaved changes?' });
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Stay' }));
    expect(panel().getByText('1 change · not saved')).toBeInTheDocument();

    openFormAt(`${currentPathname()}?newDashboard`);
    await user.click(await screen.findByRole('button', { name: 'Discard and leave' }));
    expect(await screen.findByLabelText('Name')).toBeInTheDocument();
    expect(dashboardEditor.active).toBe(false);
  });

  it('keeps the selection on a press in the toolbar, and drops it on a press on the background', async () => {
    const user = userEvent.setup();
    render(DashboardWithPanel);

    await user.click(await panel().findByRole('button', { name: 'Edit dashboard' }));
    await user.click(screen.getByRole('button', { name: 'Success rate', pressed: false }));
    const sizes = screen.getByRole('radiogroup', { name: 'Size of Success rate' });
    await user.click(within(sizes).getByRole('radio', { name: 'M' }));
    expect(screen.getByRole('radiogroup', { name: 'Size of Success rate' })).toBeInTheDocument();

    await user.click(document.body);

    expect(screen.queryByRole('radiogroup', { name: 'Size of Success rate' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Success rate', pressed: false })).toBeInTheDocument();
  });

  it('imports the layouts of an older build once, when the server has none', async () => {
    stored.set(
      'dashboards:org-1',
      JSON.stringify({ defaultId: 'b', dashboards: [{ id: 'b', name: 'Release day', widgets: [{ id: 'w1', data: 'pipelines', size: 'l' }] }] }),
    );
    render(DashboardWithPanel);

    await vi.waitFor(() => expect(server.dashboards.map(item => item.name)).toEqual(['Release day']));
    expect(stored.has('dashboards:org-1')).toBe(false);
    expect(stored.get('dashboards-default:org-1')).toBe(server.dashboards[0].id);
  });

  it('reads the dashboards again on a conflict of version, and writes over nothing', async () => {
    const user = userEvent.setup();
    render(DashboardWithPanel);

    await user.click(await panel().findByRole('button', { name: 'Edit dashboard' }));
    await vi.waitFor(() => expect(server.dashboards).toHaveLength(1));
    server.dashboards[0] = { ...server.dashboards[0], version: 7, name: 'Changed elsewhere' };
    await user.click(screen.getByRole('button', { name: 'Remove Success rate' }));
    await user.click(panel().getByRole('button', { name: 'Save layout' }));

    await vi.waitFor(() => expect(panel().getByText('Changed elsewhere')).toBeInTheDocument());
    expect(server.dashboards[0].widgets).toHaveLength(12);
    expect(server.dashboards[0].version).toBe(7);
  });
});

describe('The rename of a dashboard', () => {
  const refusal = () => Promise.reject(new ScyllaError('down', { code: 'UNAVAILABLE' }));
  const sent = expect.objectContaining({ name: 'Release day' });

  const nightBuilds = {
    id: 'dashboard-1',
    version: 1,
    teamDefault: false,
    name: 'Night builds',
    widgets: [],
    visibility: 'private',
  } satisfies StoredDashboard;

  it.each([
    ['the server has', 'update', [nightBuilds], 'Night builds', [sent]],
    // With no right to create, the page shows a first dashboard that the server does not have.
    ['the server does not have yet', 'create', [], 'Ops overview', ['org-1', sent]],
  ] as const)('keeps the dialog and the name when the server refuses, for a dashboard that %s', async (_case, call, stored, name, args) => {
    const user = userEvent.setup();
    server.dashboards = [...stored];
    const spy = vi.spyOn(server, call).mockImplementation(refusal);
    render(DashboardWithPanel);
    await user.click(await screen.findByRole('button', { name: `Actions of ${name}` }));
    await user.click(await findFloating('menuitem', 'Rename'));
    const dialog = await screen.findByRole('dialog', { name: 'Rename' });
    await focusSettled();
    const field = within(dialog).getByRole('textbox', { name: 'Name' });
    const send = within(dialog).getByRole('button', { name: 'Rename' });
    await user.clear(field);
    await user.type(field, 'Release day');

    await user.click(send);

    await vi.waitFor(() => expect(spy).toHaveBeenCalledWith(...args));
    await vi.waitFor(() => expect(field).toBeEnabled());
    expect(dialog).toBeInTheDocument();
    expect(field).toHaveValue('Release day');

    spy.mockRestore();
    await user.click(send);

    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(server.dashboards.map(item => item.name)).toContain('Release day');
  });
});

describe('The share link', () => {
  const widgets = [{ id: 'w1', data: 'success-rate' as const, size: 's' as const }];
  const openOn = (visibility: 'private' | 'workspace') => {
    server.dashboards = [
      { id: 'dash-7', name: 'Release day', widgets, version: 3, visibility, teamDefault: false },
    ];
    installTestNavigator({
      pathname: '/acme/dashboard',
      search: '?period=7d',
      params: { workspaceSlug: 'acme' },
    });
    render(DashboardPage);
  };

  it('links to the dashboard by its id, not to the default of each person, and keeps the period', async () => {
    openOn('workspace');

    await vi.waitFor(() =>
      expect(dashboardView.shareUrl).toBe(`${window.location.origin}/acme/dashboards/dash-7?period=7d`),
    );
  });

  it('gives no link to a private dashboard: no other person can open it', async () => {
    openOn('private');

    // The one widget of the dashboard of the server, not the twelve of the first layout.
    await vi.waitFor(() => expect(screen.getAllByRole('region')).toHaveLength(1));
    expect(dashboardView.shareUrl).toBeNull();
  });
});

describe('The name of the dashboard for the top bar', () => {
  const widgets = [{ id: 'w1', data: 'success-rate' as const, size: 's' as const }];
  const releaseDay: StoredDashboard = {
    id: 'dash-7',
    name: 'Release day',
    widgets,
    version: 3,
    visibility: 'workspace',
    teamDefault: false,
  };
  const dashboardsKey = ['dashboard', 'layouts', 'org-1'];
  const openOn = (dashboardId?: string) => {
    installTestNavigator({
      pathname: dashboardId ? `/acme/dashboards/${dashboardId}` : '/acme/dashboard',
      params: dashboardId ? { workspaceSlug: 'acme', dashboardId } : { workspaceSlug: 'acme' },
    });
    render(DashboardPage);
  };

  it('shows the shared empty state for a dashboard with no widget, and starts the edit mode from it', async () => {
    server.dashboards = [{ ...releaseDay, widgets: [] }];
    openOn('dash-7');

    const heading = await screen.findByRole('heading', { name: 'This dashboard has no widget yet' });
    const state = heading.closest<HTMLElement>('[data-slot="empty-state"]')!;
    expect(state).toHaveAttribute('data-size', 'default');
    expect(
      within(state).getByText('Select “Edit dashboard”, then add your first widget.'),
    ).toBeInTheDocument();

    await userEvent.click(within(state).getByRole('button', { name: 'Edit dashboard' }));

    expect(dashboardEditor.active).toBe(true);
    expect(dashboardEditor.dashboardId).toBe('dash-7');
  });

  it('has no name before the dashboards are known, then the name of the open dashboard', async () => {
    server.dashboards = [releaseDay];
    let answer = () => {};
    const list = server.list.bind(server);
    server.list = () => new Promise(resolve => (answer = () => resolve(list())));
    openOn();

    await vi.waitFor(() => expect(screen.getAllByRole('region').length).toBeGreaterThan(0));
    // The placeholder of the first load ("Ops overview") is not a dashboard of the user.
    expect(dashboardView.name).toBeUndefined();

    answer();
    await vi.waitFor(() => expect(dashboardView.name).toBe('Release day'));
  });

  it('gives the name of the dashboard of the URL, follows a rename and keeps it in the edit mode', async () => {
    server.dashboards = [releaseDay, { ...releaseDay, id: 'dash-8', name: 'Night builds' }];
    openOn('dash-8');
    await vi.waitFor(() => expect(dashboardView.name).toBe('Night builds'));

    const set = cache.queryClient.getQueryData<{ defaultId: string; dashboards: StoredDashboard[] }>(
      dashboardsKey,
    );
    cache.queryClient.setQueryData(dashboardsKey, {
      ...set,
      dashboards: set?.dashboards.map(dashboard =>
        dashboard.id === 'dash-8' ? { ...dashboard, name: 'Nightly' } : dashboard,
      ),
    });
    await vi.waitFor(() => expect(dashboardView.name).toBe('Nightly'));

    dashboardEditor.start('dash-8', widgets);
    expect(dashboardView.name).toBe('Nightly');
  });

  it('gives no name and no share link when the first load fails', async () => {
    server.list = () => Promise.reject(new ScyllaError('down', { code: 'UNAVAILABLE' }));
    openOn();

    await vi.waitFor(() =>
      expect(cache.queryClient.getQueryState(dashboardsKey)?.status).toBe('error'),
    );
    expect(dashboardView.name).toBeUndefined();
    expect(dashboardView.shareUrl).toBeNull();
  });

  describe('when the dashboards do not load', () => {
    const boom = () => Promise.reject(new ScyllaError('boom', { code: 'INTERNAL' }));
    const openWithPanel = (id?: string) => {
      navigate = installTestNavigator({
        pathname: id ? `/acme/dashboards/${id}` : '/acme/dashboard',
        params: { workspaceSlug: 'acme', ...(id && { dashboardId: id }) },
      }).navigate;
      render(DashboardWithPanel);
    };

    it('makes no new dashboard, also from the search bar: its editor would save nothing', async () => {
      server.list = boom;
      openWithPanel();
      await screen.findByRole('alert');

      const news = screen.getAllByRole('button', { name: 'New dashboard' });
      expect(news).toHaveLength(2);
      news.forEach(button => expect(button).toBeDisabled());
      // `?newDashboard` opens the form only once the dashboards are there.
      dashboardView.setCreating(true);
      await tick();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it.each([
      ['the default dashboard', undefined],
      ['the dashboard of the address', 'dash-7'],
    ])('says so in the place of %s, with a new try, and shows no dashboard', async (_name, id) => {
      server.dashboards = [releaseDay];
      const list = server.list.bind(server);
      let calls = 0;
      server.list = () => ((calls += 1) === 1 ? boom() : list());
      openWithPanel(id);

      expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load your dashboards");
      expect(screen.queryByText('Ops overview')).not.toBeInTheDocument();
      expect(screen.queryByRole('region')).not.toBeInTheDocument();
      expect(navigate).not.toHaveBeenCalled();
      for (const edit of screen.getAllByRole('button', { name: 'Edit dashboard' })) {
        expect(edit).toBeDisabled();
      }

      await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

      expect((await screen.findAllByText('Release day')).length).toBeGreaterThan(0);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: 'Edit dashboard' })[0]).toBeEnabled();
    });

    it('says that there is no network, with no dashboard and no edit', async () => {
      onlineManager.setOnline(false);
      try {
        openWithPanel();

        expect(await screen.findByRole('alert')).toHaveTextContent("You're offline");
        expect(screen.queryByText('Ops overview')).not.toBeInTheDocument();
        expect(screen.queryByRole('region')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Edit dashboard' })).toBeDisabled();
      } finally {
        onlineManager.setOnline(true);
      }
    });
  });

  it('keeps the name and the share link when a refetch of the dashboards fails', async () => {
    server.dashboards = [releaseDay];
    const list = server.list.bind(server);
    let calls = 0;
    server.list = () => {
      calls += 1;
      return calls === 1 ? list() : Promise.reject(new ScyllaError('down', { code: 'UNAVAILABLE' }));
    };
    openOn();
    await vi.waitFor(() => expect(dashboardView.name).toBe('Release day'));

    await cache.queryClient.refetchQueries({ queryKey: dashboardsKey, exact: true });

    expect(cache.queryClient.getQueryState(dashboardsKey)?.status).toBe('error');
    expect(dashboardView.name).toBe('Release day');
    expect(dashboardView.shareUrl).toBe(`${window.location.origin}/acme/dashboards/dash-7`);
  });
});
