import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi, type Mock } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { msg } from '@lingui/core/macro';
import FolderIcon from '@lucide/svelte/icons/folder';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import {
  guardLeave,
  setAppNavigator,
  setInstalledExtensions,
  setNavLinks,
  type AppNavigator,
  type AppNavLink,
  type CommandDefinition,
} from '@scylla/core-sdk';
import { dialogHoldStore } from '@scylla/ui/stores';
import { toast } from '@scylla/ui/utils';
import { focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';
import Fixture from './CommandBar.fixture.svelte';

vi.mock('svelte-sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

const WORKSPACE = { title: msg`Workspace`, id: 'workspace' };
const MACHINES = msg`Machines`;

const link = (url: string, title: ReturnType<typeof msg>, extra: Partial<AppNavLink> = {}) => ({
  href: `/acme/${url}`,
  url,
  title,
  section: WORKSPACE,
  ...extra,
});

const LINKS: AppNavLink[] = [
  link('runners', msg`Runners`, { group: MACHINES }),
  link('apps', msg`Apps`, { group: MACHINES }),
  link('account/appearance', msg`Appearance`, {
    keywords: msg`theme`,
    section: { id: 'account', title: msg`Account` },
  }),
];

const setTheme = vi.fn();
const undoTheme = vi.fn();
let theme = 'dark';
const setToggle = vi.fn();
const signOut = vi.fn();
const openWhatsNew = vi.fn();

const COMMANDS: CommandDefinition[] = [
  {
    id: 't.light',
    kind: 'choice',
    title: msg`Light theme`,
    type: msg`Theme`,
    icon: FolderIcon,
    current: () => theme === 'light',
    select: () => setTheme('light'),
  },
  {
    id: 't.dark',
    kind: 'choice',
    title: msg`Dark theme`,
    type: msg`Theme`,
    icon: FolderIcon,
    current: () => theme === 'dark',
    select: () => undoTheme('dark'),
  },
  {
    id: 't.compact',
    kind: 'toggle',
    title: msg`Compact rows`,
    type: msg`Layout`,
    icon: FolderIcon,
    on: () => false,
    set: setToggle,
  },
  {
    id: 't.form',
    kind: 'create',
    title: msg`New project`,
    icon: FolderIcon,
    permission: Permission.CREATE_PROJECT,
    form: { load: () => Promise.resolve({ default: {} as never }) },
  },
  {
    id: 't.page',
    kind: 'create',
    title: msg`New trigger`,
    icon: FolderIcon,
    form: { path: () => '/acme/triggers/new' },
  },
  {
    id: 't.sign-out',
    kind: 'confirm',
    title: msg`Sign out`,
    icon: FolderIcon,
    type: msg`Session`,
    verb: msg`Sign out`,
    question: msg`Sign out of Scylla?`,
    run: signOut,
  },
  {
    id: 't.whats-new',
    kind: 'action',
    title: msg`What's new`,
    keywords: msg`release notes`,
    icon: FolderIcon,
    run: openWhatsNew,
  },
  {
    id: 't.jobs',
    kind: 'go',
    title: msg`Jobs of this pipeline`,
    icon: FolderIcon,
    here: () => true,
    path: () => '/acme/jobs',
  },
];

const reads = () => ({
  getByWorkspaceId: vi.fn(() =>
    Promise.resolve({
      items: [
        { id: 'p1', name: 'web-api' },
        { id: 'p2', name: 'mobile-app' },
      ],
    }),
  ),
  listGroups: vi.fn(() =>
    Promise.resolve([
      { id: 'g-1', workspaceId: 'w1', name: 'Deploys' },
      { id: 'g1', workspaceId: 'w1', name: 'Backend', color: 'chart-2' },
    ]),
  ),
  getMetadataByWorkspaceId: vi.fn(() =>
    Promise.resolve({ items: [{ id: 'l1', name: 'Build web', projectId: 'p1' }] }),
  ),
  listApps: vi.fn(() =>
    Promise.resolve([
      { id: 'a1', name: 'prod-runner', runner: true, connected: true },
      { id: 'a2', name: 'release-bot', runner: false },
    ]),
  ),
  listMembers: vi.fn(() =>
    Promise.resolve([
      { actorId: 'u1', actorKind: 'user', displayName: 'Marie Dubois', handle: 'marie', roles: [] },
      { actorId: 'a1', actorKind: 'app', displayName: 'A bot', handle: 'bot', roles: [] },
    ]),
  ),
  listRoles: vi.fn((workspaceId?: string) =>
    Promise.resolve(
      workspaceId
        ? [{ key: 'r1', name: 'Reviewer', builtin: false }]
        : [{ key: 'r2', name: 'Auditor', builtin: false }],
    ),
  ),
  listByProjectId: vi.fn(() => Promise.resolve([{ name: 'DATABASE_URL' }])),
  getMine: vi.fn(() =>
    Promise.resolve([
      { id: 'w1', name: 'Acme', slug: 'acme' },
      { id: 'w2', name: 'Globex', slug: 'globex' },
    ]),
  ),
  listDashboards: vi.fn(() =>
    Promise.resolve([
      { id: 'd1', name: 'Ops overview', visibility: 'private', teamDefault: false, widgets: [] },
      {
        id: 'd2',
        name: 'Release health',
        visibility: 'workspace',
        teamDefault: false,
        createdBy: 'u1',
        widgets: [],
      },
    ]),
  ),
  listFragments: vi.fn(() => Promise.resolve([{ id: 'f1', name: 'docker-build', tags: [] }])),
  createDashboard: vi.fn(),
  getMe: vi.fn(() => Promise.resolve({ id: 'me', username: 'me' })),
  // The workspaces of other users: the server finds Alice's with a search of her name.
  listAll: vi.fn((search: { query: string }) =>
    Promise.resolve({
      items: 'alice martin'.includes(search.query)
        ? [
            {
              id: 'w9',
              name: 'Personal',
              slug: 'personal-alice',
              owner: { id: 'u9', username: 'alice', displayName: 'Alice Martin' },
              icon: { kind: 'glyph', name: 'rocket', color: 'chart-2' },
              role: '',
              memberCount: 1,
              projectCount: 4,
            },
          ]
        : [],
      nextToken: '',
      total: 1,
    }),
  ),
  run: vi.fn(() => Promise.resolve()),
  // The server search: the jobs, the triggers, the secrets of each project, the users, the packages.
  searchJobs: vi.fn((query: { text?: string }, _signal?: AbortSignal) =>
    Promise.resolve(
      'deploy'.includes(query.text ?? '') || (query.text ?? '').startsWith('9f3c')
        ? [
            {
              id: '0190aaaa-0000-7000-8000-00009f3c2a1b',
              pipelineId: 'l1',
              status: 'failed',
              createdAt: new Date(Date.now() - 3 * 60_000).toISOString(),
              source: { branch: 'feature/deploy', tag: '', title: 'Deploy the web app' },
            },
          ]
        : [],
    ),
  ),
  rerun: vi.fn(() => Promise.resolve('job-2')),
  searchTriggers: vi.fn((query: { text: string }, _signal?: AbortSignal) =>
    Promise.resolve(
      'nightly'.includes(query.text)
        ? [
            {
              trigger: {
                id: 't1',
                pipelineId: 'l1',
                name: 'Nightly',
                enabled: true,
                fromFile: false,
                source: { kind: 'cron' },
              },
              projectId: 'p1',
              pipelineName: 'Build web',
              projectName: 'web-api',
            },
          ]
        : [],
    ),
  ),
  setEnabled: vi.fn(() => Promise.resolve({})),
  searchSecrets: vi.fn((query: { text: string }, _signal?: AbortSignal) =>
    Promise.resolve(
      'stripe_key'.includes(query.text.toLowerCase())
        ? [{ secret: { id: 's9', name: 'STRIPE_KEY', projectId: 'p2' }, projectName: 'mobile-app' }]
        : [],
    ),
  ),
  searchUsers: vi.fn((text: string, _limit: number, _signal?: AbortSignal) =>
    Promise.resolve(
      !'jane doe jdoe jane@acme.test'.includes(text.toLowerCase())
        ? []
        : [
            {
              id: 'u7',
              username: 'jdoe',
              email: 'jane@acme.test',
              displayName: 'Jane Doe',
              avatarColor: '#aa3322',
              isActive: false,
            },
          ],
    ),
  ),
  listPackages: vi.fn(() =>
    Promise.resolve([
      {
        id: 'scylla/rust-build',
        name: 'rust-build',
        publisher: { handle: 'scylla' },
        versions: [{ number: 1 }, { number: 3 }],
        stars: 12,
      },
    ]),
  ),
});

let fakes: ReturnType<typeof reads>;
let teardown: (() => void)[] = [];
let navigate: Mock<AppNavigator['navigate']>;
let params: Record<string, string>;
const openForm = vi.fn();
const onOpenChange = vi.fn();

const grant = (permissions?: Permission[]) =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        {
          scope: PermissionScope.SYSTEM,
          scopeId: '',
          access: permissions ? { kind: 'restricted', permissions } : { kind: 'fullControl' },
        },
      ],
    },
  });

const open = async () => {
  render(Fixture, { openForm, onOpenChange });
  await focusSettled();
  return screen.findByRole('combobox');
};

const user = () => userEvent.setup();

const pressUndo = () => {
  const [, options] = vi.mocked(toast.success).mock.calls[0];
  (options?.action as unknown as { onClick: () => void }).onClick();
};

const option = (name: RegExp | string) => screen.findByRole('option', { name });
const options = () => screen.queryAllByRole('option');
const selected = () =>
  options()
    .find(element => element.getAttribute('aria-selected') === 'true')
    ?.getAttribute('aria-label');
const chip = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  theme = 'dark';
  localStorage.clear();
  vi.clearAllMocks();
  fakes = reads();
  params = { workspaceSlug: 'acme' };
  navigate = vi.fn<AppNavigator['navigate']>();
  setAppNavigator({
    navigate,
    back: vi.fn(),
    pathname: () => '/acme',
    search: () => '',
    params: () => params,
    trail: () => [],
  });
  setNavLinks(() => LINKS);
  setInstalledExtensions([
    {
      id: 'test',
      name: 'Test',
      version: '1.0.0',
      modules: [{ id: 't', domain: {}, commands: COMMANDS }],
    },
  ]);
  grant();
  contextStore.setState({
    workspace: { id: 'w1', name: 'Acme', slug: 'acme' },
    project: { id: 'p1', name: 'web-api' },
    pipeline: { id: null, name: null },
  });
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({
      project: {
        projectRepository: { getByWorkspaceId: fakes.getByWorkspaceId },
        projectGroupRepository: { list: fakes.listGroups },
      },
      pipeline: {
        pipelineRepository: {
          getMetadataByWorkspaceId: fakes.getMetadataByWorkspaceId,
          run: fakes.run,
        },
        fragmentRepository: { list: fakes.listFragments },
      },
      dashboard: {
        dashboardLayoutRepository: { list: fakes.listDashboards, create: fakes.createDashboard },
        dashboardPreferences: { defaultId: () => null, legacy: () => null },
      },
      user: { userRepository: { getMe: fakes.getMe, search: fakes.searchUsers } },
      jobs: {
        jobsRepository: { getNewestByWorkspaceId: fakes.searchJobs, rerun: fakes.rerun },
      },
      triggers: {
        triggersRepository: { searchWorkspace: fakes.searchTriggers, setEnabled: fakes.setEnabled },
      },
      marketplace: { marketplaceRepository: { list: fakes.listPackages } },
      apps: { appsRepository: { listApps: fakes.listApps } },
      access: { accessRepository: { listMembers: fakes.listMembers } },
      roles: { roleRepository: { list: fakes.listRoles } },
      secret: {
        secretRepository: {
          listByProjectId: fakes.listByProjectId,
          searchWorkspace: fakes.searchSecrets,
        },
      },
      workspace: { workspaceRepository: { getMine: fakes.getMine, listAll: fakes.listAll } },
    }),
  ];
});

afterEach(() => {
  teardown.forEach(restore => restore());
  setAppNavigator(null);
  setNavLinks(() => []);
  setInstalledExtensions([]);
  permissionsStore.setState({ permissions: null });
  contextStore.getState().reset();
  vi.unstubAllGlobals();
});

describe('CommandBar', () => {
  describe('what a row says', () => {
    it('finds a page with a typing error, and goes to it', async () => {
      const input = await open();
      await user().type(input, 'runnres{Enter}');

      await waitFor(() => expect(navigate).toHaveBeenCalledWith('/acme/runners', undefined));
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('shows the name, the type, the place and the verb', async () => {
      const input = await open();
      await user().type(input, 'runners');

      const row = await option('Go to the page Runners (Machines).');
      expect(within(row).getByText('Page · Machines')).toBeInTheDocument();
      expect(within(row).getByText('Go to')).toBeInTheDocument();
    });

    it('underlines the letters that matched', async () => {
      const input = await open();
      await user().type(input, 'run');

      const row = await option('Go to the page Runners (Machines).');
      expect(row.querySelector('.underline')).toHaveTextContent('Run');
    });

    it('gives the full sentence of the highlighted row in the footer', async () => {
      const input = await open();
      await user().type(input, 'light');

      await waitFor(() => expect(selected()).toMatch(/Light theme/));
      expect(
        screen.getByText('Use Light theme. Now: Dark theme. This device only.', {
          selector: 'span:not([role=option] span)',
        }),
      ).toBeInTheDocument();
    });

    it('says that the results are not exact', async () => {
      const input = await open();
      await user().type(input, 'runnres');

      expect(await screen.findByText('No exact match. Close results:')).toBeInTheDocument();
    });

    it('does not say it for an exact result', async () => {
      const input = await open();
      await user().type(input, 'runners');

      await option('Go to the page Runners (Machines).');
      expect(screen.queryByText('No exact match. Close results:')).not.toBeInTheDocument();
    });
  });

  describe('each type of result', () => {
    const go = async (text: string, sentence: string, href: string) => {
      const input = await open();
      const typing = user();
      await typing.type(input, text);
      await option(sentence);
      await waitFor(() => expect(selected()).toBe(sentence));
      await typing.keyboard('{Enter}');
      await waitFor(() => expect(navigate).toHaveBeenCalledWith(href, undefined));
    };

    it('goes to a project', () => go('web-api', 'Go to the project web-api.', '/acme/projects/p1'));

    it('opens the form of a new project in a group, with the group', () =>
      go(
        'new project deploys',
        'Open the form: New project in Deploys. Nothing changes until you submit it.',
        '/acme/projects/new?group=g-1',
      ));

    it('opens the projects page on a group', () =>
      go('backend', 'Go to the group Backend on the projects page.', '/acme/projects?group=g1'));

    it('goes to the default dashboard at its short path', () =>
      go('ops overview', 'Go to the dashboard Ops overview (Personal).', '/acme/dashboard'));

    it('goes to a shared dashboard', () =>
      go('release health', 'Go to the dashboard Release health (Shared).', '/acme/dashboards/d2'));

    it('goes to a fragment of the library', () =>
      go('docker build', 'Go to the fragment docker-build of the library.', '/acme/library/f1'));

    it('shows the number of projects of a group, and who shares a dashboard', async () => {
      const input = await open();
      const typing = user();
      await typing.type(input, 'backend');
      expect(
        within(await option(/group Backend/)).getByText('Group · 0 projects'),
      ).toBeInTheDocument();

      await typing.clear(input);
      await typing.type(input, 'release health');
      const row = await option(/Release health/);
      expect(within(row).getByText('Shared · Marie Dubois')).toBeInTheDocument();
    });

    it('goes to a pipeline, and names its project', () =>
      go(
        'build web',
        'Go to the pipeline Build web (web-api).',
        '/acme/projects/p1/pipelines/l1/jobs',
      ));

    it('goes to a runner', () =>
      go('prod-runner', 'Go to the runner prod-runner.', '/acme/runners/a1'));

    it('goes to an app', () => go('release-bot', 'Go to the app release-bot.', '/acme/apps/a2'));

    it('goes to a member', () =>
      go('marie dubois', 'Go to the member Marie Dubois (marie).', '/acme/access/members/u1'));

    it('goes to a role of the workspace', () =>
      go('reviewer', 'Go to the role Reviewer (Access).', '/acme/access/roles/r1'));

    it('goes to a role of the instance', () =>
      go('auditor', 'Go to the role Auditor (Instance).', '/admin/roles/r2'));

    it('goes to the page of a secret', () =>
      go(
        'database_url',
        'Go to the secrets page, at DATABASE_URL (web-api). The value stays hidden.',
        '/acme/projects/p1/secrets',
      ));

    it('opens the page of a form', () =>
      go(
        'new trigger',
        'Open the form: New trigger. Nothing changes until you submit it.',
        '/acme/triggers/new',
      ));

    it('switches the workspace', async () => {
      await go('globex', 'Switch to the workspace Globex.', '/globex/dashboard');

      expect(contextStore.getState().workspace).toMatchObject({ id: 'w2', slug: 'globex' });
    });

    it('keeps the workspace while the page asks about its draft', async () => {
      const asked = vi.fn(() => true);
      const stop = guardLeave(asked);
      const input = await open();
      const typing = user();
      await typing.type(input, 'globex');
      await waitFor(() => expect(selected()).toBe('Switch to the workspace Globex.'));
      await typing.keyboard('{Enter}');

      await waitFor(() => expect(asked).toHaveBeenCalled());
      expect(contextStore.getState().workspace).toMatchObject({ slug: 'acme' });
      stop();
    });

    it('opens a form, which outlives the bar', async () => {
      const input = await open();
      const typing = user();
      await typing.type(input, 'new project');
      // « New project in Deploys » matches too: the form of the command comes first.
      await option(/New project\./);
      await waitFor(() => expect(selected()).toMatch(/New project\./));
      await typing.keyboard('{Enter}');

      await waitFor(() => expect(openForm).toHaveBeenCalledOnce());
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('changes a preference at once, and gives an Undo', async () => {
      const input = await open();
      const typing = user();
      await typing.type(input, 'light');
      await option(/Light theme/);
      await waitFor(() => expect(selected()).toMatch(/Light theme/));
      await typing.keyboard('{Enter}');

      await waitFor(() => expect(setTheme).toHaveBeenCalledWith('light'));
      expect(onOpenChange).toHaveBeenCalledWith(false);
      await waitFor(() => expect(toast.success).toHaveBeenCalled());

      expect(vi.mocked(toast.success).mock.calls[0][0]).toBe('Now using: Light theme');
      pressUndo();
      expect(undoTheme).toHaveBeenCalledWith('dark');
    });

    it('turns on a setting, and gives an Undo', async () => {
      const input = await open();
      const typing = user();
      await typing.type(input, 'compact');
      const row = await option(/Compact rows/);
      expect(within(row).getByText('Turn on')).toBeInTheDocument();
      await waitFor(() => expect(selected()).toMatch(/Compact rows/));
      await typing.keyboard('{Enter}');

      await waitFor(() => expect(setToggle).toHaveBeenCalledWith(true));
      await waitFor(() => expect(toast.success).toHaveBeenCalled());
      pressUndo();
      expect(setToggle).toHaveBeenLastCalledWith(false);
    });

    it('shows the active choice as current, last, and Enter does nothing on it', async () => {
      const input = await open();
      await user().type(input, 'theme');

      await option(/Light theme/);
      const rows = options().map(element => element.getAttribute('aria-label'));
      expect(rows.indexOf('Dark theme is the current choice.')).toBeGreaterThan(
        rows.findIndex(name => name?.includes('Light theme')),
      );
      const current = await option('Dark theme is the current choice.');
      expect(current).toHaveAttribute('aria-disabled', 'true');
      expect(within(current).getByText('Current')).toBeInTheDocument();
    });
  });

  it('shows a pointer on a row', async () => {
    const input = await open();
    await user().type(input, 'runners');

    expect(await option('Go to the page Runners (Machines).')).toHaveClass('cursor-pointer');
  });

  describe('a plain action', () => {
    it('runs the function at once and closes the bar', async () => {
      const input = await open();
      const typing = user();
      await typing.type(input, 'whats');
      await option(/What's new/);
      await waitFor(() => expect(selected()).toMatch(/What's new/));
      await typing.keyboard('{Enter}');

      await waitFor(() => expect(openWhatsNew).toHaveBeenCalledOnce());
      await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    });
  });

  describe('an action with a confirmation', () => {
    const toConfirm = async (text: string, name: RegExp) => {
      const input = await open();
      const typing = user();
      await typing.type(input, text);
      await option(name);
      await waitFor(() => expect(selected()).toMatch(name));
      await typing.keyboard('{Enter}');
      return typing;
    };

    it('asks first, and a second Enter runs it', async () => {
      const typing = await toConfirm('sign out', /Sign out/);

      expect(await screen.findByText('Sign out of Scylla?')).toBeInTheDocument();
      expect(signOut).not.toHaveBeenCalled();

      await waitFor(() => expect(screen.getByRole('button', { name: 'Sign out' })).toHaveFocus());
      await typing.keyboard('{Enter}');

      await waitFor(() => expect(signOut).toHaveBeenCalledOnce());
      await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    });

    it('does not run on a key still down from the row', async () => {
      await toConfirm('sign out', /Sign out/);
      const confirm = await screen.findByRole('button', { name: 'Sign out' });
      await waitFor(() => expect(confirm).toHaveFocus());

      expect(await fireEvent.keyDown(confirm, { key: 'Enter', repeat: true })).toBe(false);
      expect(signOut).not.toHaveBeenCalled();
    });

    it('goes back to the results with Escape, and keeps the text', async () => {
      const typing = await toConfirm('sign out', /Sign out/);
      const confirm = await screen.findByRole('button', { name: 'Sign out' });
      await waitFor(() => expect(confirm).toHaveFocus());

      await typing.keyboard('{Escape}');

      expect(await screen.findByRole('combobox')).toHaveValue('sign out');
      expect(onOpenChange).not.toHaveBeenCalledWith(false);
      expect(signOut).not.toHaveBeenCalled();
    });

    it('runs a pipeline only with a word that means to run', async () => {
      const input = await open();
      const typing = user();
      await typing.type(input, 'build web');
      await option(/Go to the pipeline Build web/);
      expect(screen.queryByRole('option', { name: /Run the pipeline/ })).not.toBeInTheDocument();

      await typing.clear(input);
      await typing.type(input, 'rnu build');
      expect(await option(/Run the pipeline Run Build web/)).toBeInTheDocument();
    });

    it('runs a pipeline after the confirmation', async () => {
      const typing = await toConfirm('run build', /Run the pipeline/);

      const confirm = await screen.findByRole('button', { name: 'Run Build web' });
      expect(fakes.run).not.toHaveBeenCalled();
      await waitFor(() => expect(confirm).toHaveFocus());
      await typing.keyboard('{Enter}');

      // The command bar asks for no commit: the server picks it.
      await waitFor(() => expect(fakes.run).toHaveBeenCalledWith('l1', undefined));
    });

    it('hides the run without the permission', async () => {
      grant([Permission.LIST_PIPELINES_BY_WORKSPACE]);
      const input = await open();
      await user().type(input, 'run build');

      await option(/Go to the pipeline Build web/);
      expect(screen.queryByRole('option', { name: /Run the pipeline/ })).not.toBeInTheDocument();
    });
  });

  describe('the keyboard', () => {
    it('moves with the arrows, and loops', async () => {
      const input = await open();
      const typing = user();
      await typing.type(input, 'ap');
      await option(/Apps/);

      await waitFor(() => expect(selected()).toMatch(/Apps/));
      const count = options().filter(
        element => element.getAttribute('aria-disabled') !== 'true',
      ).length;
      const first = selected();
      for (let step = 0; step < count; step++) await typing.keyboard('{ArrowDown}');
      expect(selected()).toBe(first);
      await typing.keyboard('{ArrowUp}{ArrowDown}');
      expect(selected()).toBe(first);
    });

    it('names the new tab key of the computer', async () => {
      const input = await open();
      await user().type(input, 'runners');
      expect(await screen.findByText('Ctrl ↵')).toBeInTheDocument();
    });

    it('names the new tab key of a Mac', async () => {
      const agent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Macintosh');
      onTestFinished(() => agent.mockRestore());

      const input = await open();
      await user().type(input, 'runners');

      expect(await screen.findByText('⌘↵')).toBeInTheDocument();
    });

    it('opens a link in a new tab', async () => {
      const windowOpen = vi.fn();
      vi.stubGlobal('open', windowOpen);
      const input = await open();
      const typing = user();
      await typing.type(input, 'runners');
      await waitFor(() => expect(selected()).toMatch(/Runners/));

      await fireEvent.keyDown(input, { key: 'Enter', metaKey: true });

      expect(windowOpen).toHaveBeenCalledWith('/acme/runners', '_blank', 'noopener');
      expect(navigate).not.toHaveBeenCalled();
    });

    it('does not open a row again while Enter stays down', async () => {
      const input = await open();
      const typing = user();
      await typing.type(input, 'runners');
      await waitFor(() => expect(selected()).toMatch(/Runners/));

      await fireEvent.keyDown(input, { key: 'Enter', repeat: true });

      expect(navigate).not.toHaveBeenCalled();
    });

    it('does not pick a row while a text composes', async () => {
      const input = await open();
      const typing = user();
      await typing.type(input, 'runners');
      await waitFor(() => expect(selected()).toMatch(/Runners/));

      await fireEvent.keyDown(input, { key: 'Enter', isComposing: true });

      expect(navigate).not.toHaveBeenCalled();
    });

    it('changes the filter with Tab and Shift Tab', async () => {
      const input = await open();
      const typing = user();
      await waitFor(() => expect(chip('All')).toHaveAttribute('aria-pressed', 'true'));

      await typing.keyboard('{Tab}');
      expect(chip('Pages')).toHaveAttribute('aria-pressed', 'true');
      await typing.keyboard('{Tab}');
      expect(chip('Actions')).toHaveAttribute('aria-pressed', 'true');
      await typing.keyboard('{Shift>}{Tab}{/Shift}');
      expect(chip('Pages')).toHaveAttribute('aria-pressed', 'true');
      expect(input).toHaveFocus();
    });

    it('takes away the filter with Backspace when the text is empty', async () => {
      await open();
      const typing = user();
      await typing.keyboard('{Tab}');
      expect(chip('Pages')).toHaveAttribute('aria-pressed', 'true');

      await typing.keyboard('{Backspace}');

      expect(chip('All')).toHaveAttribute('aria-pressed', 'true');
    });

    it('leaves the filter with Escape, then the bar', async () => {
      await open();
      const typing = user();
      await typing.keyboard('{Tab}');

      await typing.keyboard('{Escape}');
      expect(chip('All')).toHaveAttribute('aria-pressed', 'true');
      expect(onOpenChange).not.toHaveBeenCalled();

      await typing.keyboard('{Escape}');
      await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    });

    it('announces the number of results', async () => {
      const input = await open();
      await user().type(input, 'runners');

      await option(/Runners/);
      expect(screen.getByRole('status')).toHaveTextContent(/Results: \d+/);
    });
  });

  describe('the filters', () => {
    it('keeps the root and the chip row inside the dialog with many chips', async () => {
      await open();

      const root = screen.getByRole('application');
      expect(root).toHaveClass('min-w-0');
      const row = chip('Pages').parentElement;
      expect(row).toHaveClass('min-w-0', 'overflow-x-auto');
    });

    it('lists the rows of a filter with no text', async () => {
      await open();
      await fireEvent.click(chip('Pages'));

      expect(await option(/Runners/)).toBeInTheDocument();
      expect(screen.queryByRole('option', { name: /New trigger/ })).not.toBeInTheDocument();
    });

    it('shows a chip only for a group with rows', async () => {
      grant([]);
      await open();

      expect(chip('Pages')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Projects' })).not.toBeInTheDocument();
    });

    it.each([
      ['>', 'Actions', /New trigger/, /Runners/],
      ['/', 'Pages', /Runners/, /New trigger/],
      ['#', 'Projects', /Go to the project web-api/, /Runners/],
      ['@', 'Team & infra', /Marie Dubois/, /Runners/],
    ])('gives %s the filter %s', async (prefix, name, shown, hidden) => {
      const input = await open();
      await user().type(input, prefix);

      expect(await option(shown)).toBeInTheDocument();
      expect(screen.queryByRole('option', { name: hidden })).not.toBeInTheDocument();
      expect(chip(name)).toHaveAttribute('aria-pressed', 'true');
    });

    it('has the five families, in a logical order', async () => {
      await open();

      await waitFor(() => expect(chip('Library')).toBeInTheDocument());
      const titles = screen
        .getAllByRole('button')
        .map(button => button.textContent?.trim())
        .filter(title =>
          ['All', 'Pages', 'Actions', 'Projects', 'Library', 'Team & infra'].includes(title ?? ''),
        );
      expect(titles).toEqual(['All', 'Pages', 'Actions', 'Projects', 'Library', 'Team & infra']);
      for (const old of ['Groups', 'Pipelines', 'Dashboards', 'Machines', 'Jobs', 'Users']) {
        expect(screen.queryByRole('button', { name: old })).not.toBeInTheDocument();
      }
    });

    it('lists the groups and the pipelines with the projects, and the fragments in the library', async () => {
      await open();
      await waitFor(() => expect(chip('Projects')).toBeInTheDocument());
      await fireEvent.click(chip('Projects'));
      expect(await option(/group Backend/)).toBeInTheDocument();
      expect(await option(/project web-api/)).toBeInTheDocument();
      expect(await option(/pipeline Build web/)).toBeInTheDocument();
      expect(screen.queryByRole('option', { name: /fragment docker-build/ })).not.toBeInTheDocument();

      await fireEvent.click(chip('Library'));
      expect(await option(/fragment docker-build/)).toBeInTheDocument();
      expect(screen.queryByRole('option', { name: /pipeline Build web/ })).not.toBeInTheDocument();
    });

    it('keeps the kinds apart with a header each inside a family', async () => {
      await open();
      await waitFor(() => expect(chip('Projects')).toBeInTheDocument());
      await fireEvent.click(chip('Projects'));

      await option(/group Backend/);
      for (const heading of ['Projects', 'Groups', 'Pipelines']) {
        expect(within(screen.getByRole('listbox')).getByText(heading)).toBeInTheDocument();
      }
    });

    it('hides a family with no result when the user types, and shows it again', async () => {
      const input = await open();
      await waitFor(() => expect(chip('Library')).toBeInTheDocument());
      const typing = user();

      await typing.type(input, 'runners');
      await option(/Runners/);
      // The stub of `animate()` keeps running: end the fade out of the chip.
      await waitFor(() => {
        vi.mocked(Element.prototype.animate).mock.results.forEach(result =>
          (result.value as { finish: () => void }).finish(),
        );
        expect(screen.queryByRole('button', { name: 'Library' })).not.toBeInTheDocument();
      });
      expect(chip('All')).toHaveAttribute('aria-pressed', 'true');

      await typing.clear(input);
      await waitFor(() => expect(chip('Library')).toBeInTheDocument());
    });

    it('marks the chip of the projects for the prefix of the work', async () => {
      const input = await open();
      await user().type(input, '#');

      await waitFor(() => expect(chip('Projects')).toHaveAttribute('aria-pressed', 'true'));
    });

    it('searches with the text after a prefix', async () => {
      const input = await open();
      await user().type(input, '#mobil');

      expect(await option('Go to the project mobile-app.')).toBeInTheDocument();
    });
  });

  describe('the groups', () => {
    it('keeps 4 rows, and the next row opens all of them', async () => {
      fakes.getByWorkspaceId.mockResolvedValue({
        items: ['a', 'b', 'c', 'd', 'e', 'f'].map(name => ({ id: name, name: `service-${name}` })),
      });
      const input = await open();
      const typing = user();
      await typing.type(input, 'service');

      const more = await option('Show all the results in Projects.');
      expect(within(more).getByText('2 more')).toBeInTheDocument();

      await fireEvent.click(more);

      expect(await option('Go to the project service-f.')).toBeInTheDocument();
      expect(chip('Projects')).toHaveAttribute('aria-pressed', 'true');
    });

    it('puts first a row that is better than the others', async () => {
      fakes.getByWorkspaceId.mockResolvedValue({ items: [{ id: 'p9', name: 'Runners' }] });
      contextStore.setState({ project: { id: null, name: null } });
      setNavLinks(() => [link('runnrs', msg`Runers of the fleet`)]);
      const input = await open();
      await user().type(input, 'runners');

      expect(await screen.findByText('Best match')).toBeInTheDocument();
      await waitFor(() => expect(options()[0]).toHaveAccessibleName('Go to the project Runners.'));
    });
  });

  describe('the start of the bar', () => {
    it('shows the preferences', async () => {
      await open();

      expect(await screen.findByText('Preferences')).toBeInTheDocument();
      expect(await option(/Light theme/)).toBeInTheDocument();
    });

    it('shows what acts on this page', async () => {
      params = { workspaceSlug: 'acme', pipelineId: 'l1' };
      await open();

      expect(await screen.findByText('On this pipeline')).toBeInTheDocument();
      expect(await option(/Jobs of this pipeline/)).toBeInTheDocument();
      expect(await option(/Run the pipeline Run Build web/)).toBeInTheDocument();
    });

    it('shows the last pick, once', async () => {
      const first = await open();
      const typing = user();
      await typing.type(first, 'runners');
      await waitFor(() => expect(selected()).toMatch(/Runners/));
      await typing.keyboard('{Enter}');
      await waitFor(() => expect(navigate).toHaveBeenCalled());
      expect(JSON.parse(localStorage.getItem('scylla-command-bar-recent:w1') ?? '[]')).toEqual([
        'page:workspace/runners',
      ]);
    });

    it('shows examples to try, and a click on one fills the field', async () => {
      const input = await open();

      expect(await screen.findByText('Try a search')).toBeInTheDocument();
      await user().click(screen.getByRole('button', { name: 'runnrs' }));

      expect(input).toHaveValue('runnrs');
      expect(screen.queryByText('Try a search')).not.toBeInTheDocument();
    });

    it('shows the examples right below the field, before the results', async () => {
      await open();

      const title = await screen.findByText('Try a search');
      const first = screen.getAllByRole('option')[0];

      expect(title.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('keeps the focus in the field while Tab cycles the filters', async () => {
      const input = await open();
      const typing = user();

      await typing.keyboard('>');
      for (let press = 0; press < 3; press++) {
        await typing.tab();
        expect(input).toHaveFocus();
      }
    });

    it('stops the examples after three picks in this workspace', async () => {
      localStorage.setItem(
        'scylla-command-bar-recent:w1',
        JSON.stringify(['page:workspace/runners', 'page:workspace/apps', 'page:account/appearance']),
      );
      await open();

      expect(await screen.findByText('Recent')).toBeInTheDocument();
      expect(screen.queryByText('Try a search')).not.toBeInTheDocument();
    });

    it('shows the examples during a tour, even with many picks', async () => {
      localStorage.setItem(
        'scylla-command-bar-recent:w1',
        JSON.stringify([
          'page:workspace/runners',
          'page:workspace/apps',
          'page:account/appearance',
          'page:workspace/runners',
        ]),
      );
      dialogHoldStore.setState({ held: true });
      onTestFinished(() => dialogHoldStore.setState({ held: false }));
      const input = await open();

      await user().click(await screen.findByRole('button', { name: 'runnrs' }));

      expect(input).toHaveValue('runnrs');
    });

    it('keeps a group and a dashboard in the recent rows', async () => {
      const input = await open();
      const typing = user();
      await typing.type(input, 'backend');
      await option(/group Backend/);
      await waitFor(() => expect(selected()).toMatch(/group Backend/));
      await typing.keyboard('{Enter}');

      expect(JSON.parse(localStorage.getItem('scylla-command-bar-recent:w1') ?? '[]')).toEqual([
        'group:g1',
      ]);
    });

    it('shows a recent dashboard first in the empty bar', async () => {
      localStorage.setItem('scylla-command-bar-recent:w1', JSON.stringify(['dashboard:d2']));
      await open();

      expect(await screen.findByText('Recent')).toBeInTheDocument();
      await waitFor(() =>
        expect(options()[0]).toHaveAccessibleName('Go to the dashboard Release health (Shared).'),
      );
    });

    it('reads a recent row from the list of this workspace', async () => {
      localStorage.setItem(
        'scylla-command-bar-recent:w1',
        JSON.stringify(['page:workspace/runners']),
      );
      await open();

      expect(await screen.findByText('Recent')).toBeInTheDocument();
      expect(options()[0]).toHaveAccessibleName('Go to the page Runners (Machines).');
    });
  });

  describe('the server search', () => {
    const JOB_ID = '0190aaaa-0000-7000-8000-00009f3c2a1b';
    const JOB_ROW = 'Go to the job #9f3c2a1b (Build web · web-api).';

    it('shows the tab of each kind that the reader can search, before a text', async () => {
      await open();

      for (const name of ['Projects', 'Library', 'Team & infra']) {
        expect(chip(name)).toBeInTheDocument();
      }
    });

    it('hides the tabs of the kinds that the reader cannot search', async () => {
      grant([Permission.LIST_PIPELINES_BY_WORKSPACE]);
      await open();

      expect(chip('Library')).toBeInTheDocument();
    });

    it('finds a job by its number after #, with the shape of its status, and opens it', async () => {
      const input = await open();
      await user().type(input, '#9f3c');

      const row = await option(JOB_ROW);
      expect(
        within(row).getByText(/Job · Build web · web-api · feature\/deploy/),
      ).toBeInTheDocument();
      expect(row.querySelector('[data-slot="status-shape"]')).not.toBeNull();
      expect(fakes.searchJobs).toHaveBeenCalledWith(
        expect.objectContaining({ workspaceId: 'w1', text: '9f3c' }),
        expect.any(AbortSignal),
      );

      await user().click(row);
      expect(navigate).toHaveBeenCalledWith(
        `/acme/projects/p1/pipelines/l1/jobs/${JOB_ID}`,
        undefined,
      );
    });

    it('shows a small line while the server searches, then the rows', async () => {
      const input = await open();
      await user().type(input, 'deploy');

      expect(await screen.findByText('Searching…')).toBeInTheDocument();
      expect(await option(JOB_ROW)).toBeInTheDocument();
      // The stub of `animate()` keeps running: end the fade out of the line.
      await waitFor(() => {
        vi.mocked(Element.prototype.animate).mock.results.forEach(result =>
          (result.value as { finish: () => void }).finish(),
        );
        expect(screen.queryByText('Searching…')).not.toBeInTheDocument();
      });
    });

    it('lists the newest jobs under the tab of the jobs, with no text', async () => {
      await open();
      await user().click(chip('Projects'));

      expect(await option(JOB_ROW)).toBeInTheDocument();
      expect(fakes.searchJobs).toHaveBeenCalledWith(
        expect.objectContaining({ text: '' }),
        expect.any(AbortSignal),
      );
    });

    it('reruns a failed job after a confirmation, then opens the new job', async () => {
      const input = await open();
      await user().type(input, 'deploy');
      await user().click(await option('Rerun the job #9f3c2a1b: you confirm in the next step.'));

      expect(screen.getByText('Rerun the job #9f3c2a1b?')).toBeInTheDocument();
      await user().click(screen.getByRole('button', { name: 'Rerun #9f3c2a1b' }));

      await waitFor(() => expect(fakes.rerun).toHaveBeenCalledWith(JOB_ID));
      await waitFor(() =>
        expect(navigate).toHaveBeenCalledWith(
          '/acme/projects/p1/pipelines/l1/jobs/job-2',
          undefined,
        ),
      );
    });

    it('disables a trigger after a destructive confirmation', async () => {
      const input = await open();
      await user().type(input, 'nightly');

      expect(await option('Go to the trigger Nightly (Build web · web-api).')).toBeInTheDocument();
      await user().click(
        await option('Disable the trigger Nightly: you confirm in the next step.'),
      );
      const confirm = screen.getByRole('button', { name: 'Disable Nightly' });
      expect(confirm).toHaveAttribute('data-variant', 'destructive');
      await user().click(confirm);

      await waitFor(() => expect(fakes.setEnabled).toHaveBeenCalledWith('t1', false));
    });

    it('finds a secret of another project by its name, and copies the name, never the value', async () => {
      const input = await open();
      const typing = user();
      await typing.type(input, 'stripe');

      const row = await option(
        'Go to the secrets page, at STRIPE_KEY (mobile-app). The value stays hidden.',
      );
      expect(within(row).getByText('Secret · mobile-app · Project scope')).toBeInTheDocument();
      await typing.click(
        await option('Copy the name of the secret STRIPE_KEY. The value stays hidden.'),
      );

      await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Name copied: STRIPE_KEY'));
      expect(await navigator.clipboard.readText()).toBe('STRIPE_KEY');
    });

    it('finds a user of the instance, with its email and its state', async () => {
      const input = await open();
      await user().type(input, 'jane');

      const row = await option('Go to the user Jane Doe (jane@acme.test) in the administration.');
      expect(within(row).getByText('User · jane@acme.test · Disabled')).toBeInTheDocument();
    });

    it('finds a package of the marketplace, with its publisher, its version and its stars', async () => {
      const input = await open();
      await user().type(input, 'rust');

      const row = await option('Go to the package rust-build (scylla) of the marketplace.');
      expect(within(row).getByText('Package · scylla · Version 3 · 12 stars')).toBeInTheDocument();
    });

    it('keeps a picked job in the recent rows of the next opening', async () => {
      const input = await open();
      await user().type(input, 'deploy');
      await user().click(await option(JOB_ROW));

      const [stored] = JSON.parse(localStorage.getItem('scylla-command-bar-recent:w1') ?? '[]');
      expect(stored).toMatchObject({ id: `job:${JOB_ID}`, name: '#9f3c2a1b' });

      cleanup();
      await open();
      expect(await screen.findByText('Recent')).toBeInTheDocument();
      expect(options()[0]).toHaveAccessibleName(JOB_ROW);
    });
  });

  describe('the state of the lists', () => {
    it('does not say "nothing" while a list reads', async () => {
      fakes.getByWorkspaceId.mockReturnValue(new Promise(() => undefined) as never);
      const input = await open();
      await user().type(input, 'zzzzzz');

      expect(await screen.findByText('Reading the lists…')).toBeInTheDocument();
      expect(screen.queryByText('Nothing matches this search.')).not.toBeInTheDocument();
    });

    it('says which list failed, not "nothing"', async () => {
      fakes.getByWorkspaceId.mockRejectedValue(new Error('down'));
      const input = await open();
      await user().type(input, 'zzzzzz');

      expect(
        await screen.findByText('These lists could not be read: Projects.'),
      ).toBeInTheDocument();
      expect(screen.queryByText('Nothing matches this search.')).not.toBeInTheDocument();
    });

    it('says "nothing" when all the lists answered', async () => {
      const input = await open();
      await user().type(input, 'zzzzzz');

      expect(await screen.findByText('Nothing matches this search.')).toBeInTheDocument();
    });

    it('keeps one height with all the results, with few and with none', async () => {
      const input = await open();
      const list = document.querySelector<HTMLElement>('[data-slot="command-list"]')!;
      const hint = document.querySelector<HTMLElement>('[data-part="command-hint"]')!;
      // jsdom has no layout: the classes give the height.
      expect(list).toHaveClass('h-[min(26rem,55dvh)]', 'overflow-y-auto', 'relative');
      expect(hint).toHaveClass('min-h-12.25', 'sm:min-h-0');
      // A scroll bar under the chips, when they do not fit, would add its height.
      const chips = screen.getByRole('button', { name: 'All' }).parentElement!;
      expect(chips).toHaveClass('[scrollbar-width:none]!');
      expect(hint.firstElementChild).toHaveClass('line-clamp-2', 'sm:line-clamp-1');

      await user().type(input, 'zzzzzz');
      const nothing = await screen.findByText('Nothing matches this search.');

      expect(list).toContainElement(nothing);
      // In the center of the list, and out of its flow.
      expect(nothing).toHaveClass('absolute', 'inset-0', 'items-center', 'justify-center');
    });

    it('finds the workspace of another user by its owner, for an instance admin', async () => {
      const input = await open();
      await user().type(input, 'alice');

      expect(
        await screen.findByText('Alice Martin · Instance admin · Members: 1 · Projects: 4'),
      ).toBeInTheDocument();
      await waitFor(() =>
        expect(fakes.listAll).toHaveBeenLastCalledWith(
          expect.objectContaining({ query: 'alice', othersOnly: true }),
        ),
      );
      const row = screen.getByRole('option', { name: 'Switch to Personal of Alice Martin' });
      // The icon of the workspace, in place of the building.
      expect(row.querySelector('[data-slot="entity-icon"] svg')).toHaveAttribute(
        'stroke',
        'var(--chart-2)',
      );
    });
  });

  describe('the permissions', () => {
    it('reads no list without its permission', async () => {
      grant([]);
      await open();
      await focusSettled();

      expect(fakes.getByWorkspaceId).not.toHaveBeenCalled();
      expect(fakes.getMetadataByWorkspaceId).not.toHaveBeenCalled();
      expect(fakes.listApps).not.toHaveBeenCalled();
      expect(fakes.listMembers).not.toHaveBeenCalled();
      expect(fakes.listByProjectId).not.toHaveBeenCalled();
      expect(fakes.listGroups).not.toHaveBeenCalled();
      expect(fakes.listDashboards).not.toHaveBeenCalled();
      expect(fakes.listFragments).not.toHaveBeenCalled();
    });

    it('creates no dashboard when it opens in a workspace with none', async () => {
      fakes.listDashboards.mockResolvedValue([]);
      setNavLinks(() => [...LINKS, link('dashboard', msg`Dashboard`)]);
      await open();

      await waitFor(() => expect(chip('Pages')).toBeInTheDocument());
      await fireEvent.click(chip('Pages'));

      expect(await screen.findAllByRole('option', { name: 'Go to the page Dashboard.' })).toHaveLength(2);
      expect(fakes.listDashboards).toHaveBeenCalledWith('w1');
      expect(fakes.createDashboard).not.toHaveBeenCalled();
    });

    it('reads the groups, the dashboards and the fragments each with its own permission', async () => {
      grant([Permission.LIST_PROJECTS_BY_WORKSPACE, Permission.READ_WORKSPACE]);
      await open();

      await waitFor(() => expect(fakes.listGroups).toHaveBeenCalledWith('w1'));
      await waitFor(() => expect(fakes.listDashboards).toHaveBeenCalledWith('w1'));
      expect(fakes.listFragments).not.toHaveBeenCalled();
    });

    it('hides a command without its permission', async () => {
      grant([]);
      const input = await open();
      await user().type(input, 'new project');

      await waitFor(() =>
        expect(screen.queryByRole('option', { name: /New project/ })).not.toBeInTheDocument(),
      );
    });

    it('reads the secrets of the open project only', async () => {
      await open();

      await waitFor(() => expect(fakes.listByProjectId).toHaveBeenCalledWith('p1'));
    });
  });
});
