import { describe, it, expect, vi, afterEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { expectNoLayoutShift } from '@test/layout.ts';
import { fakePollTimers } from '@test/queries.ts';
import { focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';
import AddAppDialog from './AddAppDialog.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const app = {
  id: 'app-1',
  workspaceId: 'ws-1',
  name: 'release-bot',
  runner: false,
  connected: false,
  lastSeenAt: '',
  host: null,
  createdAt: '2026-11-04T00:00:00.000Z',
  runningJobs: 0,
  disabledAt: '',
};

const limits = { preset: 'read_only', actions: [], projectIds: [] };

let teardown: Array<() => void> = [];

const setUp = (extra: Permission[] = [], { projectsFail = false } = {}) => {
  permissionsStore.setState({
    permissions: {
      scopes: [
        {
          scope: PermissionScope.WORKSPACE,
          scopeId: 'ws-1',
          access: {
            kind: 'restricted',
            permissions: [Permission.CREATE_APP, Permission.READ_APP, ...extra],
          },
        },
      ],
    },
  });
  const apps = {
    createApp: vi.fn().mockResolvedValue({
      app,
      joinCode: { code: 'JOIN-55', expiresAt: new Date(Date.now() + 900_000).toISOString() },
      accessGranted: true,
    }),
    grantRoles: vi.fn().mockResolvedValue(undefined),
    setIcon: vi.fn().mockResolvedValue({ ...app, icon: { kind: 'glyph', name: 'key', color: 'chart-2' } }),
    createToken: vi.fn().mockResolvedValue({
      token: {
        id: 't-1',
        name: 'deploy-script',
        hint: 'scya_...x7Q2',
        createdBy: 'u-1',
        createdAt: '2026-11-04T00:00:00.000Z',
        expiresAt: '2027-02-02T00:00:00.000Z',
        lastUsedAt: '',
        revokedAt: '',
        limits,
      },
      secret: 'scya_SECRET42',
    }),
    addCiIdentity: vi.fn().mockResolvedValue({
      id: 'ci-1',
      provider: 'github',
      issuer: 'https://token.actions.githubusercontent.com',
      repository: 'acme/release-tools',
      gitRef: 'refs/heads/main',
      environment: '',
      limits: { preset: 'full', actions: [], projectIds: [] },
      createdAt: '2026-11-04T00:00:00.000Z',
      lastUsedAt: '',
    }),
    getApp: vi
      .fn()
      .mockResolvedValueOnce({ app, keys: [] })
      .mockResolvedValue({
        app,
        keys: [{ id: 'k-1', label: 'backup-01', createdAt: '', revokedAt: '', lastUsedAt: '' }],
      }),
  };
  const listProjects = vi.fn().mockResolvedValue({
    items: [{ id: 'p-1', name: 'api' }],
    pagination: { page: 1, pageSize: 100, total: 1 },
  });
  if (projectsFail) listProjects.mockRejectedValue(new Error('raw text'));
  const projects = { getByWorkspaceId: listProjects };
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({ apps: { appsRepository: apps }, project: { projectRepository: projects } }),
  ];
  const setOpen = vi.fn();
  render(AddAppDialog, {
    open: true,
    setOpen,
    workspaceId: 'ws-1',
    workspaceName: 'acme',
  });
  return { apps, setOpen };
};

const throughRoles = async (user: ReturnType<typeof userEvent.setup>) => {
  const dialog = await screen.findByRole('dialog');
  await focusSettled();
  await user.type(within(dialog).getByLabelText('Name'), 'release-bot');
  await user.click(within(dialog).getByRole('button', { name: 'Next' }));
  return dialog;
};

afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
  vi.useRealTimers();
});

describe('AddAppDialog', () => {
  it('gives the app the icon that an admin chose, just after its creation', async () => {
    const { apps } = setUp([Permission.SET_APP_ICON]);
    const user = userEvent.setup();
    const dialog = await screen.findByRole('dialog');
    await focusSettled();

    const field = within(dialog).getByRole('group', { name: 'Icon' });
    await user.click(within(field).getByRole('button', { name: 'Change the icon' }));
    await user.click(within(dialog).getByRole('button', { name: 'key' }));
    await user.click(within(dialog).getByRole('button', { name: 'Color 2' }));
    // The editor is a second screen of the dialog: Back gives the step again.
    const editor = within(dialog).getByRole('region', { name: 'Icon' });
    await user.click(within(editor).getByRole('button', { name: 'Back' }));
    await user.type(within(dialog).getByLabelText('Name'), 'release-bot');
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.type(await within(dialog).findByLabelText('Token name'), 'deploy-script');
    await user.click(within(dialog).getByRole('button', { name: 'Create token' }));

    await waitFor(() =>
      expect(apps.setIcon).toHaveBeenCalledWith('app-1', {
        kind: 'glyph',
        name: 'key',
        color: 'chart-2',
      }),
    );
    expect(apps.setIcon.mock.invocationCallOrder[0]).toBeLessThan(
      apps.createToken.mock.invocationCallOrder[0],
    );
  });

  it('says that the projects did not load, for the roles and for the limits of the token', async () => {
    setUp([], { projectsFail: true });
    const user = userEvent.setup();
    const dialog = await screen.findByRole('dialog');
    await focusSettled();

    await user.click(within(dialog).getByRole('button', { name: 'Add project roles' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent("We couldn't load the projects");

    await throughRoles(user);
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.click(await within(dialog).findByRole('button', { name: 'Change' }));
    await user.click(within(dialog).getByRole('radio', { name: 'Some projects' }));

    const box = within(dialog).getByRole('radio', { name: 'Some projects' }).closest('fieldset')!;
    expect(await within(box).findByRole('alert')).toHaveTextContent("We couldn't load the projects");
    expect(within(dialog).queryByText('No project yet.')).not.toBeInTheDocument();
  });

  it('has no icon field for a user who may not change the icon of an app', async () => {
    setUp();
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).queryByRole('group', { name: 'Icon' })).not.toBeInTheDocument();
  });

  it('keeps the two buttons of the footer in place at each step, and marks the ones that close', async () => {
    setUp();
    const user = userEvent.setup();
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    const footer = dialog.querySelector<HTMLElement>('[data-slot="dialog-footer"]')!;
    const [back, next] = within(footer).getAllByRole('button');
    // Both buttons are watched: Back has nothing before it, and Next has Back before it. The note
    // of the step comes after them in the DOM, but it sits at the left edge and does not push them.
    const watch = { within: footer };

    expect(dialog).toHaveAttribute('data-size', 'xl');
    expect(within(footer).getByText('Step 1 of 3')).toHaveAttribute(
      'data-slot',
      'dialog-footer-note',
    );
    expect(back).toHaveAccessibleName('Cancel');
    expect(back).toHaveAttribute('data-dialog-dismiss');

    await user.type(within(dialog).getByLabelText('Name'), 'release-bot');
    await expectNoLayoutShift(() => user.click(next), [back, next], watch);
    expect(back).toHaveAccessibleName('Back');
    expect(back).not.toHaveAttribute('data-dialog-dismiss');
    expect(within(footer).getByText('Step 2 of 3')).toBeInTheDocument();

    await expectNoLayoutShift(() => user.click(next), [back, next], watch);
    expect(next).toHaveAccessibleName('Create token');

    await user.type(await within(dialog).findByLabelText('Token name'), 'deploy-script');
    await expectNoLayoutShift(
      async () => {
        await user.click(next);
        await screen.findByText('release-bot is ready');
      },
      [back, next],
      watch,
    );
    expect(back).toHaveAccessibleName('Close');
    expect(back).toHaveAttribute('data-dialog-dismiss');
    expect(next).toHaveAccessibleName('Open app');
  });

  it('starts each step at the top of its body, also after Back: the title is in view', async () => {
    setUp();
    const user = userEvent.setup();
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    // jsdom has no layout: the scroll position of the card is a value that the test sets.
    Object.defineProperty(dialog, 'scrollTop', { configurable: true, writable: true, value: 63 });

    await user.type(within(dialog).getByLabelText('Name'), 'release-bot');
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await within(dialog).findByText('Step 2 of 3');
    expect(dialog.scrollTop).toBe(0);

    dialog.scrollTop = 40;
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await within(dialog).findByLabelText('Token name');
    expect(dialog.scrollTop).toBe(0);

    dialog.scrollTop = 40;
    await user.click(within(dialog).getByRole('button', { name: 'Back' }));
    await within(dialog).findByText('Step 2 of 3');
    expect(dialog.scrollTop).toBe(0);
  });

  it('stays open on Escape and on a click outside: only one of its buttons closes it', async () => {
    const { setOpen } = setUp();
    const user = userEvent.setup();
    const dialog = await throughRoles(user);

    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(setOpen).not.toHaveBeenCalled();

    // `fireEvent`: the open dialog puts `pointer-events: none` on `<body>`, which userEvent does
    // not click through. The layer of the dialog reads a `pointerdown` of the document, out of the
    // box of the dialog (jsdom gives it a box of 0 at the origin).
    await fireEvent.pointerDown(document.body, { clientX: 600, clientY: 600 });
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(setOpen).not.toHaveBeenCalled();

    await user.click(dialog.querySelector<HTMLElement>('[data-dialog-close]')!);
    expect(setOpen).toHaveBeenCalledWith(false);
  });

  it('turns Back off in its place while the app is made: a close then would lose the secret', async () => {
    const { apps } = setUp();
    const token = await apps.createToken();
    let answer = () => {};
    apps.createToken.mockReturnValueOnce(new Promise(resolve => (answer = () => resolve(token))));
    const user = userEvent.setup();
    const dialog = await throughRoles(user);
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.type(await within(dialog).findByLabelText('Token name'), 'deploy-script');
    const footer = dialog.querySelector<HTMLElement>('[data-slot="dialog-footer"]')!;
    const [back, next] = within(footer).getAllByRole('button');

    await expectNoLayoutShift(
      async () => {
        await user.click(next);
        await waitFor(() => expect(back).toBeDisabled());
      },
      [back, next],
      { within: footer },
    );
    expect(back).toHaveAccessibleName('Back');

    answer();
    expect(await screen.findByText('release-bot is ready')).toBeInTheDocument();
    await waitFor(() => expect(back).toBeEnabled());
    expect(back).toHaveAccessibleName('Close');
  });

  it('stays open while the app is made: the close button is off in its place, Escape does nothing', async () => {
    const { apps, setOpen } = setUp();
    const token = await (apps.createToken as () => Promise<unknown>)();
    let answer = () => {};
    apps.createToken.mockReturnValueOnce(new Promise(resolve => (answer = () => resolve(token))));
    const user = userEvent.setup();
    const dialog = await throughRoles(user);
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.type(await within(dialog).findByLabelText('Token name'), 'deploy-script');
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
    expect(setOpen).not.toHaveBeenCalled();

    answer();
    expect(await screen.findByText('release-bot is ready')).toBeInTheDocument();
    await waitFor(() => expect(close).toBeEnabled());
  });

  it('keeps its buttons off for 500 ms after the secret shows: a double click does not open the app', async () => {
    const { setOpen } = setUp();
    let user = userEvent.setup();
    const dialog = await throughRoles(user);
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.type(await within(dialog).findByLabelText('Token name'), 'deploy-script');
    const footer = dialog.querySelector<HTMLElement>('[data-slot="dialog-footer"]')!;
    const [back, next] = within(footer).getAllByRole('button');
    const cross = dialog.querySelector<HTMLElement>('[data-dialog-close]')!;
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    await user.click(next);
    await vi.advanceTimersByTimeAsync(50);
    expect(within(dialog).getByText('scya_SECRET42')).toBeInTheDocument();

    // The second click of a double click lands on Open app, which took the place of Create token.
    await vi.advanceTimersByTimeAsync(150);
    expect(next).toHaveAccessibleName('Open app');
    expect(next).toBeDisabled();
    expect(back).toBeDisabled();
    expect(cross).toBeDisabled();
    await user.click(next);
    await user.click(back);
    await user.click(cross);
    expect(setOpen).not.toHaveBeenCalled();
    expect(within(dialog).getByText('scya_SECRET42')).toBeInTheDocument();

    await vi.advanceTimersByTimeAsync(300);
    expect(next).toBeEnabled();
    expect(cross).toBeEnabled();
    await user.click(back);
    expect(setOpen).toHaveBeenCalledWith(false);
  });

  it('says what is missing at each step, and goes no further', async () => {
    const { apps } = setUp();
    const user = userEvent.setup();
    const dialog = await screen.findByRole('dialog');
    await focusSettled();

    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    const name = within(dialog).getByLabelText('Name');
    await waitFor(() => expect(name).toHaveFocus());
    expect(name).toHaveAccessibleDescription('Fill in this field.');

    await user.type(name, 'release-bot');
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.click(await within(dialog).findByRole('radio', { name: /API token/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.click(await within(dialog).findByRole('button', { name: 'Create token' }));
    const token = within(dialog).getByLabelText('Token name');
    await waitFor(() => expect(token).toHaveFocus());
    expect(token).toHaveAccessibleDescription('Fill in this field.');
    expect(apps.createApp).not.toHaveBeenCalled();
  });

  it('makes one app on two clicks of Create token in the same instant', async () => {
    const { apps } = setUp();
    const user = userEvent.setup();
    const dialog = await throughRoles(user);
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.type(await within(dialog).findByLabelText('Token name'), 'deploy-script');
    const create = within(dialog).getByRole('button', { name: 'Create token' });

    // Two clicks before the page renders again: the button is not off yet.
    await fireEvent.click(create);
    await fireEvent.click(create);

    expect(await screen.findByText('release-bot is ready')).toBeInTheDocument();
    expect(apps.createApp).toHaveBeenCalledTimes(1);
    expect(apps.createToken).toHaveBeenCalledTimes(1);
  });

  it('makes an app with a read-only API token and shows its secret once', async () => {
    const { apps } = setUp();
    const user = userEvent.setup();
    const dialog = await throughRoles(user);

    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.type(await within(dialog).findByLabelText('Token name'), 'deploy-script');
    await user.click(within(dialog).getByRole('button', { name: 'Create token' }));

    await waitFor(() =>
      expect(apps.createToken).toHaveBeenCalledWith('app-1', {
        name: 'deploy-script',
        expiry: 90,
        limits,
      }),
    );
    expect(apps.createApp).toHaveBeenCalledWith('ws-1', 'release-bot', false);
    expect(apps.grantRoles).toHaveBeenCalledWith('ws-1', 'app-1', [
      { projectId: null, role: 'member' },
    ]);
    expect(await screen.findByText('release-bot is ready')).toBeInTheDocument();
    expect(screen.getByText('scya_SECRET42')).toBeInTheDocument();
    expect(screen.getByText('Shown once')).toBeInTheDocument();
    expect(screen.getByText(/PipelineService\/ListWorkspacePipelines/)).toBeInTheDocument();
  });

  it('limits a token to custom actions when the user changes a box', async () => {
    const { apps } = setUp();
    const user = userEvent.setup();
    const dialog = await throughRoles(user);

    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.type(await within(dialog).findByLabelText('Token name'), 'runner');
    await user.click(within(dialog).getByRole('button', { name: 'Advanced: choose the actions' }));
    await user.click(within(dialog).getByRole('checkbox', { name: 'Run' }));
    await user.click(within(dialog).getByRole('button', { name: 'Create token' }));

    await waitFor(() => expect(apps.createToken).toHaveBeenCalled());
    const input = apps.createToken.mock.calls[0][1];
    expect(input.limits.preset).toBe('custom');
    expect(input.limits.actions).toContain('scylla.pipelines.v1.PipelineService/RunPipeline');
    expect(input.limits.actions).toContain('scylla.projects.v1.ProjectService/GetProject');
  });

  it('trusts the jobs of a GitHub repository on a branch', async () => {
    const { apps } = setUp();
    const user = userEvent.setup();
    const dialog = await throughRoles(user);

    await user.click(within(dialog).getByRole('radio', { name: /CI identity/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await user.type(await within(dialog).findByLabelText('Repository'), 'acme/release-tools');
    await user.click(within(dialog).getByRole('button', { name: 'Add identity' }));

    await waitFor(() =>
      expect(apps.addCiIdentity).toHaveBeenCalledWith('app-1', {
        provider: 'github',
        issuer: '',
        repository: 'acme/release-tools',
        gitRef: 'refs/heads/main',
        environment: '',
        limits: { preset: 'full', actions: [], projectIds: [] },
      }),
    );
    expect(
      await screen.findByText('The CI identity of acme/release-tools is ready'),
    ).toBeInTheDocument();
    expect(screen.getByText(/ExchangeCiToken/)).toBeInTheDocument();
  });

  it('gives a join code to a server with a key pair and waits for it', async () => {
    fakePollTimers();
    const { apps } = setUp();
    const user = userEvent.setup();
    const dialog = await throughRoles(user);

    await user.click(within(dialog).getByRole('radio', { name: /Key pair/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));

    await waitFor(() => expect(apps.createApp).toHaveBeenCalledWith('ws-1', 'release-bot', false));
    expect(await screen.findByText('JOIN-55')).toBeInTheDocument();
    expect(screen.getByText('Waiting for the server to join…')).toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(2_000);

    expect(await screen.findByText('A server joined with a new key.')).toBeInTheDocument();
  });
});
