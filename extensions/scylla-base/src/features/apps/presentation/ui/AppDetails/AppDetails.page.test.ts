import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import { tick } from 'svelte';
import userEvent from '@testing-library/user-event';
import { toast } from 'svelte-sonner';
import { getQueryClient } from '@scylla/core-sdk';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { addRow, expectAddRow } from '@test/add-row.ts';
import { entersWith, expectNoLayoutShift, leaves, sizeBoxes } from '@test/layout.ts';
import { findFloating, focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';
import { installTestNavigator } from '@test/navigator.ts';
import AppDetails from './AppDetails.page.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const DAY = 24 * 60 * 60 * 1000;
const at = (days: number) => new Date(Date.now() + days * DAY).toISOString();

const app = {
  id: '01JC3NAAAAAAAAAAAAAAAA8QW',
  workspaceId: 'ws-1',
  name: 'release-bot',
  runner: false,
  connected: false,
  lastSeenAt: '',
  host: null,
  createdAt: '2026-11-02T00:00:00.000Z',
  runningJobs: 0,
  disabledAt: '',
};

const limits = { preset: 'deploy' as const, actions: [], projectIds: [] };

const token = {
  id: 't-1',
  name: 'deploy-script',
  hint: 'scya_7Hq2…',
  createdBy: 'u-1',
  createdAt: at(-1),
  expiresAt: at(9.2),
  lastUsedAt: at(-0.1),
  revokedAt: '',
  limits,
};

const identity = {
  id: 'ci-1',
  provider: 'github' as const,
  issuer: '',
  repository: 'acme/release-tools',
  gitRef: 'refs/heads/main',
  environment: '',
  limits: { preset: 'full' as const, actions: [], projectIds: [] },
  createdAt: at(-2),
  lastUsedAt: at(-0.01),
};

const ALL = [
  Permission.READ_APP,
  Permission.CREATE_APP,
  Permission.DELETE_APP,
  Permission.REVOKE_APP_KEY,
  Permission.LIST_WORKSPACE_MEMBERS,
];

let teardown: Array<() => void> = [];
let apps: Record<string, ReturnType<typeof vi.fn>>;
let access: { listAccess: ReturnType<typeof vi.fn> };
let listProjects: ReturnType<typeof vi.fn>;
let navigate: ReturnType<typeof vi.fn>;
/** Changes the fake answers before the page asks for them. */
let beforeRender = () => {};

const setUp = (permissions = ALL) => {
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
    getApp: vi.fn().mockResolvedValue({
      app,
      keys: [
        {
          id: 'k-01JC3P2X9D',
          label: 'backup-01.acme.lan',
          createdAt: at(-2),
          revokedAt: '',
          lastUsedAt: '',
        },
      ],
    }),
    listTokens: vi.fn().mockResolvedValue([token]),
    listCiIdentities: vi.fn().mockResolvedValue([identity]),
    revokeToken: vi.fn().mockResolvedValue(undefined),
    createToken: vi
      .fn()
      .mockResolvedValue({ token: { ...token, id: 't-2', name: 'nightly' }, secret: 'scya_NEW' }),
    deleteApp: vi.fn().mockResolvedValue(undefined),
    setIcon: vi.fn().mockResolvedValue(app),
  };
  access = { listAccess: vi.fn().mockResolvedValue([]) };
  listProjects = vi.fn().mockResolvedValue({
    items: [],
    pagination: { page: 1, pageSize: 100, total: 0 },
  });
  const projects = { getByWorkspaceId: listProjects };
  const cache = withQueryClient();
  const navigator = installTestNavigator({ pathname: '/acme/apps/x' });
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
  return render(AppDetails, { appId: app.id });
};

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  teardown.forEach(restore => restore());
  beforeRender = () => {};
  permissionsStore.setState({ permissions: null });
});

describe('AppDetails', () => {
  it('keeps the page when a refresh fails', async () => {
    setUp();
    const title = await screen.findByRole('heading', { name: 'release-bot' });
    apps.getApp.mockRejectedValue(new Error('raw text'));

    await getQueryClient().refetchQueries();

    expect(apps.getApp).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'release-bot' })).toBe(title);
  });

  it('lists the credentials of the app, with their expiry and their last use', async () => {
    setUp();

    expect(await screen.findByRole('heading', { name: 'release-bot' })).toBeInTheDocument();
    expect(await screen.findByText('deploy-script')).toBeInTheDocument();
    expect(screen.getByText('Expires in 9 days')).toBeInTheDocument();
    expect(screen.getByText('Deploy · all projects')).toBeInTheDocument();
    expect(await screen.findByText('acme/release-tools')).toBeInTheDocument();
    expect(screen.getByText('branch main')).toBeInTheDocument();
    expect(screen.getByText('No secret to expire')).toBeInTheDocument();
    expect(screen.getByText('backup-01.acme.lan')).toBeInTheDocument();
    expect(screen.getByText('No expiry')).toBeInTheDocument();
    expect(screen.getByText('With CI identity (OIDC) GitHub Actions.')).toBeInTheDocument();
  });

  it('gives each credential the height of a list row, with its kind as a line of its own', async () => {
    setUp();

    const row = (await screen.findByText('backup-01.acme.lan')).closest('tr') as HTMLElement;
    expect(row).toHaveClass('h-14');
    expect(within(row).getByText('Key pair')).toHaveClass('block');
  });

  it('keeps the header on an error, with the kind of the page as its title and no action', async () => {
    beforeRender = () => apps.getApp.mockRejectedValue(new Error('raw text'));
    setUp();

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    const title = screen.getByRole('heading', { level: 1, name: 'App' });
    expect(within(title.closest('header')!).queryByRole('button')).not.toBeInTheDocument();
  });

  it('ends with a space under the last card, above a floating button at the bottom right', async () => {
    const { container } = setUp();

    await screen.findByRole('heading', { name: 'release-bot' });

    expect(container.firstElementChild).toHaveClass('pb-20');
  });

  it('revokes a token after a confirmation', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Actions for deploy-script' }));
    await user.click(await findFloating('menuitem', 'Revoke'));
    const confirm = await screen.findByRole('alertdialog');
    expect(within(confirm).getByText('Revoke deploy-script?')).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Revoke' }));

    await waitFor(() => expect(apps.revokeToken).toHaveBeenCalledWith(app.id, 't-1'));
  });

  it('keeps the texts and the button of the confirmation while it closes', async () => {
    setUp();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Actions for deploy-script' }));
    await user.click(await findFloating('menuitem', 'Revoke'));
    const confirm = await screen.findByRole('alertdialog');
    const button = within(confirm).getByRole('button', { name: 'Revoke' });
    const text = confirm.textContent;

    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));

    expect(text).toContain('Revoke deploy-script?');
    expect(confirm.textContent).toBe(text);
    expect(button).toHaveTextContent('Revoke');
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });

  it('adds an API token and shows its secret once', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'Add a credential' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.type(await within(dialog).findByLabelText('Token name'), 'nightly');
    await user.click(within(dialog).getByRole('button', { name: 'Create token' }));

    await waitFor(() =>
      expect(apps.createToken).toHaveBeenCalledWith(app.id, {
        name: 'nightly',
        expiry: 90,
        limits: { preset: 'read_only', actions: [], projectIds: [] },
      }),
    );
    expect(await within(dialog).findByText('scya_NEW')).toBeInTheDocument();
  });

  it('says in "Add a credential" that the projects did not load, never "No project yet."', async () => {
    beforeRender = () => listProjects.mockRejectedValue(new Error('raw text'));
    setUp();
    const user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'Add a credential' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.click(await within(dialog).findByRole('button', { name: 'Change' }));
    await user.click(within(dialog).getByRole('radio', { name: 'Some projects' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent("We couldn't load the projects");
    expect(within(dialog).queryByText('No project yet.')).not.toBeInTheDocument();
  });

  it('keeps the main action of "Add a credential" in place, up to a lone Close', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'Add a credential' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    const footer = dialog.querySelector<HTMLElement>('[data-slot="dialog-footer"]')!;
    const [cancel, main] = within(footer).getAllByRole('button');
    const watch = { within: footer, align: 'end' as const };

    expect(dialog).toHaveAttribute('data-size', 'xl');
    expect(cancel).toHaveAccessibleName('Cancel');
    expect(cancel).toHaveAttribute('data-dialog-dismiss');
    await expectNoLayoutShift(() => user.click(main), [cancel, main], watch);
    expect(cancel).toHaveAccessibleName('Back');
    expect(cancel).not.toHaveAttribute('data-dialog-dismiss');
    expect(main).toHaveAccessibleName('Create token');

    await user.type(await within(dialog).findByLabelText('Token name'), 'nightly');
    await expectNoLayoutShift(
      async () => {
        await user.click(main);
        await within(dialog).findByText('scya_NEW');
      },
      main,
      watch,
    );
    expect(within(footer).getAllByRole('button')).toEqual([main]);
    expect(main).toHaveAccessibleName('Close');
    expect(main).toHaveAttribute('data-variant', 'outline');
    expect(main).toHaveAttribute('data-dialog-dismiss');
  });

  it('turns Back of "Add a credential" off in its place while the token is made', async () => {
    setUp();
    const created = await (apps.createToken as () => Promise<unknown>)();
    let answer = () => {};
    apps.createToken.mockReturnValueOnce(new Promise(resolve => (answer = () => resolve(created))));
    const user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'Add a credential' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.type(await within(dialog).findByLabelText('Token name'), 'nightly');
    const footer = dialog.querySelector<HTMLElement>('[data-slot="dialog-footer"]')!;
    const [back, main] = within(footer).getAllByRole('button');

    // A click on Back or Cancel at this time would lose the secret of a token that exists.
    await expectNoLayoutShift(
      async () => {
        await user.click(main);
        await waitFor(() => expect(back).toBeDisabled());
      },
      [back, main],
      { within: footer, align: 'end' },
    );
    expect(back).toHaveAccessibleName('Back');

    answer();
    expect(await within(dialog).findByText('scya_NEW')).toBeInTheDocument();
  });

  it('keeps "Add a credential" open while the token is made: its close button is off', async () => {
    setUp();
    const created = await (apps.createToken as () => Promise<unknown>)();
    let answer = () => {};
    apps.createToken.mockReturnValueOnce(new Promise(resolve => (answer = () => resolve(created))));
    const user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'Add a credential' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.type(await within(dialog).findByLabelText('Token name'), 'nightly');
    const close = within(dialog).getByRole('button', { name: 'Close' });

    // A close at this time would lose the secret of a token that exists.
    await expectNoLayoutShift(
      async () => {
        await user.click(within(dialog).getByRole('button', { name: 'Create token' }));
        await waitFor(() => expect(close).toBeDisabled());
      },
      close,
      { within: dialog, align: 'end' },
    );
    await user.click(close);
    await user.keyboard('{Escape}');
    expect(dialog).toBeInTheDocument();

    answer();
    expect(await within(dialog).findByText('scya_NEW')).toBeInTheDocument();
    await waitFor(() => expect(close).toBeEnabled());
  });

  it('makes one token on two clicks of Create token in the same instant', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'Add a credential' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.type(await within(dialog).findByLabelText('Token name'), 'nightly');
    const create = within(dialog).getByRole('button', { name: 'Create token' });

    // Two clicks before the page renders again: the button is not off yet.
    await fireEvent.click(create);
    await fireEvent.click(create);

    expect(await within(dialog).findByText('scya_NEW')).toBeInTheDocument();
    expect(apps.createToken).toHaveBeenCalledTimes(1);
  });

  it('keeps the buttons of "Add a credential" off for 500 ms after the secret shows', async () => {
    setUp();
    let user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'Add a credential' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.type(await within(dialog).findByLabelText('Token name'), 'nightly');
    const footer = dialog.querySelector<HTMLElement>('[data-slot="dialog-footer"]')!;
    const [, main] = within(footer).getAllByRole('button');
    const cross = dialog.querySelector<HTMLElement>('[data-dialog-close]')!;
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    try {
      await user.click(main);
      await vi.advanceTimersByTimeAsync(50);
      expect(within(dialog).getByText('scya_NEW')).toBeInTheDocument();

      // The second click of a double click lands on Close, which took the place of Create token.
      await vi.advanceTimersByTimeAsync(150);
      expect(main).toHaveAccessibleName('Close');
      expect(main).toBeDisabled();
      expect(cross).toBeDisabled();
      await user.click(main);
      await user.click(cross);
      await vi.advanceTimersByTimeAsync(0);
      expect(dialog).toHaveAttribute('data-state', 'open');
      expect(within(dialog).getByText('scya_NEW')).toBeInTheDocument();

      await vi.advanceTimersByTimeAsync(300);
      expect(main).toBeEnabled();
      expect(cross).toBeEnabled();
      await user.click(main);
    } finally {
      vi.useRealTimers();
    }
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('keeps "Add a credential" open on Escape: only one of its buttons closes it', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'Add a credential' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.keyboard('{Escape}');
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(dialog).toHaveAttribute('data-state', 'open');

    await user.click(dialog.querySelector<HTMLElement>('[data-dialog-close]')!);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('starts "Add a credential" again at the choice after a Close', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'Add a credential' }))[0]);
    let dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.click(within(dialog).getByRole('radio', { name: /Key pair/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.click(await within(dialog).findByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(screen.getAllByRole('button', { name: 'Add a credential' })[0]);
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('radio', { name: /API token/ })).toBeChecked();
    expect(within(dialog).getByRole('button', { name: 'Next' })).toBeInTheDocument();
  });

  it('deletes the app only after its name is typed', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Delete app' }));
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.type(within(dialog).getByLabelText('Type release-bot to confirm'), 'release-bot');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(apps.deleteApp).toHaveBeenCalledWith(app.id));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('App deleted'));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/acme/apps', undefined));
  });

  it('asks nothing more about the app after its delete: the server would refuse', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Delete app' }));
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.type(within(dialog).getByLabelText('Type release-bot to confirm'), 'release-bot');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/acme/apps', undefined));

    expect(apps.getApp).toHaveBeenCalledTimes(1);
    expect(apps.listTokens).toHaveBeenCalledTimes(1);
    expect(apps.listCiIdentities).toHaveBeenCalledTimes(1);
  });

  it('names the column of the menus for the screen readers only', async () => {
    setUp();

    await screen.findByRole('button', { name: 'Actions for deploy-script' });
    const header = screen.getByRole('columnheader', { name: 'Actions' });
    expect(within(header).getByText('Actions')).toHaveClass('sr-only');
  });

  it('hides the actions that the user may not use', async () => {
    setUp([Permission.READ_APP]);

    expect(await screen.findByText('deploy-script')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add a credential' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Actions for deploy-script' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete app' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Disable' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'App icon' })).not.toBeInTheDocument();
    const header = screen.getByRole('heading', { level: 1 }).closest('header')!;
    expect(within(header).queryByRole('button', { name: 'Change the icon…' })).toBeNull();
  });

  it('gives the icon of the app to an admin of the workspace, as for a runner', async () => {
    setUp([...ALL, Permission.SET_APP_ICON]);
    const user = userEvent.setup();

    expect(await screen.findByRole('heading', { name: 'App icon' })).toBeInTheDocument();
    const card = screen.getByRole('heading', { name: 'App icon' }).closest<HTMLElement>(
      '[data-slot="card"]',
    )!;
    await user.click(within(card).getByRole('button', { name: 'Change the icon…' }));
    const dialog = await screen.findByRole('dialog', { name: 'App icon' });
    await user.click(within(dialog).getByRole('button', { name: 'key' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(apps.setIcon).toHaveBeenCalledWith(app.id, {
        kind: 'glyph',
        name: 'key',
        color: 'muted-foreground',
      }),
    );
  });

  it('opens the icon from the avatar of the header, for an admin of the workspace', async () => {
    setUp([...ALL, Permission.SET_APP_ICON]);
    const user = userEvent.setup();

    const header = (await screen.findByRole('heading', { level: 1 })).closest('header')!;
    const avatar = within(header).getByRole('button', { name: 'Change the icon…' });
    expect(avatar).toHaveClass('cursor-pointer');
    avatar.focus();
    await user.keyboard('{Enter}');

    expect(await screen.findByRole('dialog', { name: 'App icon' })).toBeInTheDocument();
  });
});

/** `only`: the start of the queries that match. By default each one, with the reduced motion. */
const onAPhone = (only = '') => {
  sizeBoxes(343);
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.startsWith(only),
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
};

describe('AppDetails on a phone', () => {
  it('lists the credentials as cards, with their actions, and no table', async () => {
    onAPhone();
    setUp();

    expect(await screen.findByText('Deploy · all projects')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Actions for deploy-script' })).toBeInTheDocument();
  });
});

describe('the roles that do not load', () => {
  const compactError = () =>
    waitFor(() => {
      const state = document.querySelector<HTMLElement>('[data-slot="error-state"]');
      expect(state).toHaveAttribute('data-size', 'compact');
      return state!;
    });

  it('shows the error with a retry in the card, and not an app with no role', async () => {
    setUp([...ALL, Permission.MANAGE_WORKSPACE_GRANTS]);
    access.listAccess.mockRejectedValue(new Error('raw text'));

    const alert = await compactError();

    expect(within(alert).getByText("We couldn't load the roles")).toBeInTheDocument();
    expect(alert).toHaveTextContent('Something went wrong. Try again in a moment.');
    expect(screen.getByRole('heading', { level: 2, name: 'Roles' })).toBeInTheDocument();
    expect(screen.queryByText('No role: the app can do nothing yet.')).not.toBeInTheDocument();
    // The card does not know which roles the app has: it offers none to add.
    expect(screen.queryByText('Add a role')).not.toBeInTheDocument();
  });

  it('gives the reason of a refused call, then shows the roles after "Try again"', async () => {
    setUp();
    const error = new ScyllaError('nope', { code: 'PERMISSION_DENIED' });
    access.listAccess.mockRejectedValue(error);
    const alert = await compactError();
    expect(within(alert).getByText(error.userMessage())).toBeInTheDocument();
    const retry = within(alert).getByRole('button', { name: 'Try again' });
    let answer!: (value: unknown) => void;
    access.listAccess.mockReturnValueOnce(new Promise(resolve => (answer = resolve)));

    await userEvent.click(retry);
    expect(document.querySelector('[data-slot="error-state"]')).toBe(alert);
    expect(retry).toHaveAttribute('aria-disabled', 'true');
    vi.mocked(Element.prototype.animate).mockClear();
    answer([]);

    const text = await screen.findByText('No role: the app can do nothing yet.');
    expect(leaves(alert)).toBe(true);
    expect(entersWith(text)).toBe(true);
  });
});

describe('a role change with a refresh that fails', () => {
  const entry = (role: string) => ({
    actorId: app.id,
    actorKind: 'app',
    displayName: app.name,
    handle: '',
    role,
  });

  const { setPermissions } = permissionsStore.getState();
  afterEach(() => permissionsStore.setState({ setPermissions }));

  it('shows the roles as they are now', async () => {
    // A role change reads the permissions of the caller again: they stay the same here.
    permissionsStore.setState({ setPermissions: vi.fn() });
    const change = {
      grant: vi.fn().mockResolvedValue(undefined),
      revoke: vi.fn().mockResolvedValue(undefined),
    };
    beforeRender = () => {
      Object.assign(access, change);
      access.listAccess.mockResolvedValue([entry('viewer')]);
    };
    setUp([...ALL, Permission.MANAGE_WORKSPACE_GRANTS]);
    const remove = await screen.findByRole('button', { name: 'Take back Viewer' });
    access.listAccess.mockRejectedValue(new Error('raw text'));

    await userEvent.click(screen.getByText('Add a role'));
    await userEvent.click(await findFloating('option', 'Member'));
    expect(await screen.findByRole('button', { name: 'Take back Member' })).toBeInTheDocument();
    expect(change.grant).toHaveBeenCalledOnce();
    await waitFor(() => expect(access.listAccess).toHaveBeenCalledTimes(2));

    await userEvent.click(remove);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Take back Viewer' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('button', { name: 'Take back Member' })).toBeInTheDocument();
    expect(document.querySelector('[data-slot="error-state"]')).toBeNull();
  });
});

describe('the credentials that do not load', () => {
  const NONE = 'No credential yet. Add one so the app can sign in.';
  const refused = new ScyllaError('nope', { code: 'PERMISSION_DENIED' });
  const card = async () => {
    const heading = await screen.findByRole('heading', { level: 2, name: 'Credentials' });
    return within(heading.closest<HTMLElement>('[data-slot="card"]')!);
  };
  /** The lists of the cache whose last fetch failed. */
  const failedLists = () =>
    getQueryClient()
      .getQueryCache()
      .findAll({ queryKey: ['apps'], predicate: query => query.state.status === 'error' })
      .map(query => query.queryKey[1]);
  /** The text in the part that stays: the part that it replaces fades out over it. */
  const staying = async (credentials: Awaited<ReturnType<typeof card>>, text: string) =>
    waitFor(() => {
      const found = credentials.queryAllByText(text).filter(node => !leaves(node));
      expect(found).toHaveLength(1);
      return found[0];
    });
  const withNoKey = () => apps.getApp.mockResolvedValue({ app, keys: [] });

  it('keeps the credentials that loaded, and says that the API tokens are missing', async () => {
    beforeRender = () => apps.listTokens.mockRejectedValue(refused);
    setUp();
    const credentials = await card();

    const alert = await credentials.findByRole('alert');
    expect(alert).toHaveAttribute('data-size', 'compact');
    expect(within(alert).getByText("We couldn't load the API tokens")).toBeInTheDocument();
    expect(within(alert).getByText(refused.userMessage())).toBeInTheDocument();
    await staying(credentials, 'acme/release-tools');
    await staying(credentials, 'backup-01.acme.lan');

    let answer!: (value: unknown) => void;
    apps.listTokens.mockReturnValueOnce(new Promise(resolve => (answer = resolve)));
    const retry = within(alert).getByRole('button', { name: 'Try again' });
    await userEvent.click(retry);
    expect(credentials.getByRole('alert')).toBe(alert);
    expect(retry).toHaveAttribute('aria-disabled', 'true');
    expect(within(alert).getByText("We couldn't load the API tokens")).toBeInTheDocument();
    answer([token]);

    expect(await credentials.findByText('deploy-script')).toBeInTheDocument();
    expect(leaves(alert)).toBe(true);
    // The table with all the rows takes the place of the other one: the height of the box moves.
    const tables = credentials.getAllByRole('table');
    expect(tables.filter(table => !leaves(table))).toHaveLength(1);
    expect(tables.filter(leaves)).not.toHaveLength(0);
    // Only the part that failed is asked again.
    expect(apps.listCiIdentities).toHaveBeenCalledTimes(1);
  });

  it('says that the CI identities are missing, next to the tokens', async () => {
    beforeRender = () => apps.listCiIdentities.mockRejectedValue(new Error('raw text'));
    setUp();
    const credentials = await card();

    const alert = await credentials.findByRole('alert');

    expect(within(alert).getByText("We couldn't load the CI identities")).toBeInTheDocument();
    expect(alert).toHaveTextContent('Something went wrong');
    expect(alert).not.toHaveTextContent('raw text');
    await staying(credentials, 'deploy-script');
  });

  it('shows the error in the place of the list, and not an app with no credential', async () => {
    beforeRender = () => {
      withNoKey();
      apps.listTokens.mockRejectedValue(refused);
      apps.listCiIdentities.mockRejectedValue(refused);
    };
    setUp();
    const credentials = await card();

    expect(
      await credentials.findByText("We couldn't load the API tokens and the CI identities"),
    ).toBeInTheDocument();
    const alert = credentials.getByRole('alert');
    expect(credentials.queryByText(NONE)).not.toBeInTheDocument();
    for (const table of credentials.queryAllByRole('table')) expect(leaves(table)).toBe(true);

    apps.listTokens.mockResolvedValue([]);
    apps.listCiIdentities.mockResolvedValue([]);
    vi.mocked(Element.prototype.animate).mockClear();
    await userEvent.click(credentials.getByRole('button', { name: 'Try again' }));

    const none = await credentials.findByText(NONE);
    expect(leaves(alert)).toBe(true);
    expect(entersWith(none)).toBe(true);
  });

  it('does not say that the app has no credential while a part of them loads', async () => {
    let answer!: (value: unknown) => void;
    beforeRender = () => {
      withNoKey();
      apps.listCiIdentities.mockResolvedValue([]);
      apps.listTokens.mockReturnValue(new Promise(resolve => (answer = resolve)));
    };
    setUp();
    const credentials = await card();
    await waitFor(() => expect(apps.listTokens).toHaveBeenCalled());

    expect(credentials.queryByText(NONE)).not.toBeInTheDocument();
    answer([]);

    expect(await credentials.findByText(NONE)).toBeInTheDocument();
  });

  describe('the Activity card', () => {
    const activity = async () => {
      const heading = await screen.findByRole('heading', { level: 2, name: 'Activity' });
      return within(heading.closest<HTMLElement>('[data-slot="card"]')!);
    };
    const NEVER = 'No credential signed in yet.';

    it('does not say that no credential signed in while they load', async () => {
      let answer!: (value: unknown) => void;
      beforeRender = () => {
        withNoKey();
        apps.listCiIdentities.mockResolvedValue([]);
        apps.listTokens.mockReturnValue(new Promise(resolve => (answer = resolve)));
      };
      setUp();
      const card = await activity();

      expect(card.getByRole('status', { name: 'Loading…' })).toBeInTheDocument();
      expect(card.queryByText(NEVER)).not.toBeInTheDocument();
      answer([]);

      expect(await card.findByText(NEVER)).toBeInTheDocument();
    });

    it('gives no last use when a part of the credentials did not load: it can be too old', async () => {
      beforeRender = () => apps.listCiIdentities.mockRejectedValue(refused);
      setUp();
      const card = await activity();

      expect(await card.findByText('The last use is not known.')).toBeInTheDocument();
      expect(card.queryByText(/^Last used/)).not.toBeInTheDocument();
      expect(card.queryByText(NEVER)).not.toBeInTheDocument();
    });
  });

  it('shows the error on a phone too', async () => {
    onAPhone();
    beforeRender = () => {
      withNoKey();
      apps.listTokens.mockRejectedValue(refused);
      apps.listCiIdentities.mockResolvedValue([]);
    };
    setUp();
    const credentials = await card();

    expect(await credentials.findByText("We couldn't load the API tokens")).toBeInTheDocument();
    expect(credentials.queryByText(NONE)).not.toBeInTheDocument();
  });

  it('keeps the error with no new row until each answer of the new try came', async () => {
    onAPhone();
    beforeRender = () => {
      withNoKey();
      apps.listTokens.mockRejectedValue(refused);
      apps.listCiIdentities.mockRejectedValue(refused);
    };
    setUp();
    const credentials = await card();
    await credentials.findByText("We couldn't load the API tokens and the CI identities");
    const alert = credentials.getByRole('alert');
    let answer!: (value: unknown) => void;
    apps.listTokens.mockResolvedValue([token]);
    apps.listCiIdentities.mockReturnValueOnce(new Promise(resolve => (answer = resolve)));

    await userEvent.click(credentials.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(failedLists()).toEqual([]));
    expect(credentials.getByRole('alert')).toBe(alert);
    expect(leaves(alert)).toBe(false);
    expect(credentials.queryByText('deploy-script')).not.toBeInTheDocument();
    answer([identity]);

    expect(await credentials.findByText('deploy-script')).toBeInTheDocument();
    expect(credentials.getByText('acme/release-tools')).toBeInTheDocument();
    expect(leaves(alert)).toBe(true);
  });

  it('keeps the error and the focus of its button when only a part of the new try works', async () => {
    beforeRender = () => {
      withNoKey();
      apps.listTokens.mockRejectedValue(refused);
      apps.listCiIdentities.mockRejectedValue(refused);
    };
    setUp();
    const credentials = await card();
    await credentials.findByText("We couldn't load the API tokens and the CI identities");
    const alert = credentials.getByRole('alert');
    const retry = within(alert).getByRole('button', { name: 'Try again' });
    apps.listTokens.mockResolvedValue([token]);

    await userEvent.click(retry);

    expect(await credentials.findByText('deploy-script')).toBeInTheDocument();
    expect(await credentials.findByText("We couldn't load the CI identities")).toBeInTheDocument();
    expect(credentials.getByRole('alert')).toBe(alert);
    expect(retry).toHaveFocus();
  });

  it('puts the cards of a phone in the place of the bar, in one box, when they load', async () => {
    onAPhone('(max-width');
    const answers: Array<() => void> = [];
    const held = (value: unknown) =>
      new Promise(resolve => answers.push(() => resolve(value)));
    beforeRender = () => {
      withNoKey();
      apps.listTokens.mockReturnValue(held([token]));
      apps.listCiIdentities.mockReturnValue(held([identity]));
    };
    setUp();
    const credentials = await card();
    const bar = await credentials.findByRole('status', { name: 'Loading…' });
    for (const answer of answers) {
      answer();
      await tick();
    }

    const name = await credentials.findByText('deploy-script');
    expect(await credentials.findByText('acme/release-tools')).toBeInTheDocument();
    // The bar stays in the box while it fades out: `morphHeight` moves the height one time.
    const box = name.closest<HTMLElement>('.items-start')!;
    const parts = [...box.children] as HTMLElement[];
    expect(parts.map(part => part.contains(bar))).toEqual([true, false]);
    expect(leaves(bar)).toBe(true);
    expect(leaves(name)).toBe(false);
  });

  it('keeps the list when a refresh fails', async () => {
    setUp();
    const credentials = await card();
    await credentials.findByText('deploy-script');
    await credentials.findByText('acme/release-tools');
    apps.listTokens.mockRejectedValue(refused);
    apps.listCiIdentities.mockRejectedValue(refused);

    await getQueryClient().refetchQueries({ queryKey: ['apps'] });

    expect(failedLists()).toEqual(['tokens', 'ci']);
    expect(credentials.queryByRole('alert')).not.toBeInTheDocument();
    expect(credentials.getByText('deploy-script')).toBeInTheDocument();
    expect(credentials.getByText('acme/release-tools')).toBeInTheDocument();
  });
});

describe('the end of the credentials', () => {
  it('opens the form of a new credential', async () => {
    setUp();
    await expectAddRow('Add a credential');

    await userEvent.click(addRow()!);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('is not there for a person who may not add one', async () => {
    setUp([Permission.READ_APP]);
    expect(await screen.findByText('deploy-script')).toBeInTheDocument();
    expect(addRow()).toBeNull();
  });
});

describe('who ends a credential', () => {
  afterEach(() => localStorage.removeItem('userId'));

  const NAMES = ['deploy-script', 'acme/release-tools', 'backup-01.acme.lan'];
  /** The credentials with a menu: a token, a CI identity, a key pair. */
  const endable = async () => {
    await screen.findByText('deploy-script');
    await screen.findByText('acme/release-tools');
    return screen
      .getAllByRole('row')
      .filter(row => within(row).queryByRole('button', { name: /^Actions for/ }))
      .map(row => NAMES.find(name => row.textContent?.includes(name)));
  };

  it.each([
    ['an admin of the keys ends the three', 'u-2', [Permission.REVOKE_APP_KEY], NAMES],
    ['the creator of the app ends the CI identity and the key', 'u-1', [], NAMES.slice(1)],
    ['another person who can create an app ends none', 'u-2', [Permission.CREATE_APP], []],
    ['a session with no user ends none', '', [], []],
  ])('%s', async (_name, userId, permissions, ends) => {
    if (userId) localStorage.setItem('userId', userId);
    beforeRender = () =>
      apps.getApp.mockResolvedValue({
        app: { ...app, createdBy: 'u-1' },
        keys: [
          { id: 'k-1', label: NAMES[2], createdAt: at(-2), revokedAt: '', lastUsedAt: '' },
        ],
      });
    setUp([Permission.READ_APP, ...permissions]);

    expect(await endable()).toEqual(ends);
  });
});
