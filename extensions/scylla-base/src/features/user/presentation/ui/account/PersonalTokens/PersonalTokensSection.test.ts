import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { contextStore } from '@platform/context';
import { getQueryClient } from '@scylla/core-sdk';
import { addRow, expectAddRow } from '@test/add-row.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { expectNoLayoutShift } from '@test/layout.ts';
import { findFloating, focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';
import PersonalTokensSection from './PersonalTokensSection.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const DAY = 24 * 60 * 60 * 1000;
const at = (days: number) => new Date(Date.now() + days * DAY).toISOString();

const token = (id: string, expiresIn: number, overrides: Record<string, unknown> = {}) => ({
  id,
  name: id,
  hint: 'scyp_...x7Q2',
  createdBy: 'u-1',
  createdAt: at(-10),
  expiresAt: at(expiresIn),
  lastUsedAt: '',
  revokedAt: '',
  limits: { preset: 'read_only', actions: [], projectIds: [] },
  ...overrides,
});

const TOKENS = [
  token('laptop-cli', 62.2, { limits: { preset: 'full', actions: [], projectIds: [] } }),
  token('report-script', 5.2),
  token('old-cli', -3),
];

let teardown: Array<() => void> = [];
let users: Record<string, ReturnType<typeof vi.fn>>;

/** The answer to the read of the projects. */
let listProjects: ReturnType<typeof vi.fn>;
/** Changes the fake answers before the page asks for them. */
let beforeRender = () => {};

/** `list`: the read of the tokens, when the test drives its answers. */
const setUp = (state: Record<string, unknown> = {}, list?: ReturnType<typeof vi.fn>) => {
  contextStore.setState({ workspace: { id: 'ws-1', name: 'acme', slug: 'acme' } });
  users = {
    listPersonalTokens:
      list ??
      vi
        .fn()
        .mockResolvedValue({ tokens: TOKENS, enabled: true, refusedWorkspaceIds: [], ...state }),
    createPersonalToken: vi.fn().mockResolvedValue({
      token: token('nightly', 90),
      secret: 'scyp_SECRET',
    }),
    revokePersonalToken: vi.fn().mockResolvedValue(undefined),
  };
  listProjects = vi.fn().mockResolvedValue({
    items: [],
    pagination: { page: 1, pageSize: 100, total: 0 },
  });
  const projects = { getByWorkspaceId: listProjects };
  beforeRender();
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({
      user: { userRepository: users },
      project: { projectRepository: projects },
    }),
  ];
  render(PersonalTokensSection);
};

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  teardown.forEach(restore => restore());
  beforeRender = () => {};
});

/** The shape has the color of the state: its text is neutral. */
const shapeBeside = (text: HTMLElement) =>
  text.parentElement!.querySelector('[data-slot="status-shape"]');

describe('PersonalTokensSection', () => {
  it('lists the tokens with their limits, their expiry and their last use', async () => {
    setUp();

    expect(await screen.findByText('laptop-cli')).toBeInTheDocument();
    expect(screen.getByText('Full · all projects')).toBeInTheDocument();
    expect(screen.getByText('Expires in 62 days')).toBeInTheDocument();
    const soon = screen.getByText('Expires in 5 days');
    expect(shapeBeside(soon)).toHaveAttribute('data-state', 'pending');
    const expired = screen.getByText(/Expired on/);
    expect(shapeBeside(expired)).toHaveAttribute('data-state', 'failed');
    expect(screen.getAllByText('Never').length).toBe(3);
  });

  it('gives each row the height of a list row', async () => {
    setUp();

    expect((await screen.findByText('laptop-cli')).closest('tr')).toHaveClass('h-14');
  });

  it('makes a token and shows its secret one time', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'New token' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.type(within(dialog).getByLabelText('Token name'), 'nightly');
    await user.click(within(dialog).getByRole('button', { name: 'Create token' }));

    await waitFor(() =>
      expect(users.createPersonalToken).toHaveBeenCalledWith({
        name: 'nightly',
        expiry: 90,
        limits: { preset: 'read_only', actions: [], projectIds: [] },
      }),
    );
    expect(await within(dialog).findByText('scyp_SECRET')).toBeInTheDocument();
    expect(within(dialog).getByText('Your new token')).toBeInTheDocument();
    expect(within(dialog).getByText(/ListWorkspacePipelines/)).toBeInTheDocument();
  });

  const openTheProjects = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click((await screen.findAllByRole('button', { name: 'New token' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.click(within(dialog).getByRole('button', { name: 'Change' }));
    await user.click(within(dialog).getByRole('radio', { name: 'Some projects' }));
    return dialog;
  };

  it('says in the dialog that the projects did not load, never "No project yet."', async () => {
    beforeRender = () => listProjects.mockRejectedValue(new Error('raw text'));
    setUp();

    const dialog = await openTheProjects(userEvent.setup());

    expect(await within(dialog).findByRole('alert')).toHaveTextContent("We couldn't load the projects");
    expect(within(dialog).queryByText('No project yet.')).not.toBeInTheDocument();
  });

  it('has no project to choose, and does not wait for them, with no workspace', async () => {
    beforeRender = () => contextStore.setState({ workspace: { id: null, name: null, slug: null } });
    setUp();

    const dialog = await openTheProjects(userEvent.setup());

    expect(within(dialog).getByText('No project yet.')).toBeInTheDocument();
    expect(listProjects).not.toHaveBeenCalled();
  });

  it('keeps "Create token" in place, as a lone Close that is marked', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'New token' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    const footer = dialog.querySelector<HTMLElement>('[data-slot="dialog-footer"]')!;
    const [cancel, create] = within(footer).getAllByRole('button');

    expect(dialog).toHaveAttribute('data-size', 'xl');
    expect(within(footer).getByText('Step 1 of 2')).toHaveAttribute(
      'data-slot',
      'dialog-footer-note',
    );
    expect(cancel).toHaveAttribute('data-dialog-dismiss');
    expect(create).not.toHaveAttribute('data-dialog-dismiss');

    await user.type(within(dialog).getByLabelText('Token name'), 'nightly');
    await expectNoLayoutShift(
      async () => {
        await user.click(create);
        await within(dialog).findByText('scyp_SECRET');
      },
      create,
      // Create is the last button at the right edge. The note of the step comes after it in the DOM,
      // but it sits at the left edge and does not push it: the check stops at the button itself (the
      // same node, the same content, the same parents).
      { within: create },
    );
    expect(within(footer).getAllByRole('button')).toEqual([create]);
    expect(create).toHaveAccessibleName('Close');
    expect(create).toHaveAttribute('data-variant', 'outline');
    expect(create).toHaveAttribute('data-dialog-dismiss');
    expect(within(footer).getByText('Step 2 of 2')).toBeInTheDocument();
  });

  it('turns Cancel off in its place while the token is made: a close then would lose the secret', async () => {
    setUp();
    const created = await (users.createPersonalToken as () => Promise<unknown>)();
    let answer = () => {};
    users.createPersonalToken.mockReturnValueOnce(
      new Promise(resolve => (answer = () => resolve(created))),
    );
    const user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'New token' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    const footer = dialog.querySelector<HTMLElement>('[data-slot="dialog-footer"]')!;
    const [cancel, create] = within(footer).getAllByRole('button');
    await user.type(within(dialog).getByLabelText('Token name'), 'nightly');

    await expectNoLayoutShift(
      async () => {
        await user.click(create);
        await waitFor(() => expect(cancel).toBeDisabled());
      },
      [cancel, create],
      { within: footer, align: 'end' },
    );
    expect(cancel).toHaveAccessibleName('Cancel');

    answer();
    expect(await within(dialog).findByText('scyp_SECRET')).toBeInTheDocument();
  });

  it('starts "New personal token" again at an empty form after a Close', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'New token' }))[0]);
    let dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.type(within(dialog).getByLabelText('Token name'), 'nightly');
    await user.click(within(dialog).getByRole('button', { name: 'Create token' }));
    await within(dialog).findByText('scyp_SECRET');
    const footer = dialog.querySelector<HTMLElement>('[data-slot="dialog-footer"]')!;
    // Close is off for the time of a double click after the secret shows.
    const close = within(footer).getByRole('button', { name: 'Close' });
    await waitFor(() => expect(close).toBeEnabled());
    await user.click(close);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(screen.getAllByRole('button', { name: 'New token' })[0]);
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('Token name')).toHaveValue('');
    expect(within(dialog).queryByText('scyp_SECRET')).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Create token' })).toBeInTheDocument();
    expect(within(dialog).getByText('Step 1 of 2')).toBeInTheDocument();
  });

  it('keeps "New personal token" open while the token is made: its close button is off', async () => {
    setUp();
    const created = await (users.createPersonalToken as () => Promise<unknown>)();
    let answer = () => {};
    users.createPersonalToken.mockReturnValueOnce(
      new Promise(resolve => (answer = () => resolve(created))),
    );
    const user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'New token' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.type(within(dialog).getByLabelText('Token name'), 'nightly');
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
    expect(await within(dialog).findByText('scyp_SECRET')).toBeInTheDocument();
    await waitFor(() => expect(close).toBeEnabled());
  });

  it('makes one token on two clicks of Create token in the same instant', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'New token' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.type(within(dialog).getByLabelText('Token name'), 'nightly');
    const create = within(dialog).getByRole('button', { name: 'Create token' });

    // Two clicks before the page renders again: the button is not off yet.
    await fireEvent.click(create);
    await fireEvent.click(create);

    expect(await within(dialog).findByText('scyp_SECRET')).toBeInTheDocument();
    expect(users.createPersonalToken).toHaveBeenCalledTimes(1);
  });

  it('keeps its buttons off for 500 ms after the secret shows: a double click does not lose it', async () => {
    setUp();
    let user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'New token' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.type(within(dialog).getByLabelText('Token name'), 'nightly');
    const footer = dialog.querySelector<HTMLElement>('[data-slot="dialog-footer"]')!;
    const [, main] = within(footer).getAllByRole('button');
    const cross = dialog.querySelector<HTMLElement>('[data-dialog-close]')!;
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    try {
      await user.click(main);
      await vi.advanceTimersByTimeAsync(50);
      expect(within(dialog).getByText('scyp_SECRET')).toBeInTheDocument();

      // The second click of a double click lands on Close, which took the place of Create token.
      await vi.advanceTimersByTimeAsync(150);
      expect(main).toHaveAccessibleName('Close');
      expect(main).toBeDisabled();
      expect(cross).toBeDisabled();
      await user.click(main);
      await user.click(cross);
      await vi.advanceTimersByTimeAsync(0);
      expect(dialog).toHaveAttribute('data-state', 'open');
      expect(within(dialog).getByText('scyp_SECRET')).toBeInTheDocument();

      await vi.advanceTimersByTimeAsync(300);
      expect(main).toBeEnabled();
      expect(cross).toBeEnabled();
      await user.click(main);
    } finally {
      vi.useRealTimers();
    }
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('keeps "New personal token" open on Escape: only one of its buttons closes it', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'New token' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.keyboard('{Escape}');
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(dialog).toHaveAttribute('data-state', 'open');

    await user.click(dialog.querySelector<HTMLElement>('[data-dialog-close]')!);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('asks for a name before it makes a token', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click((await screen.findAllByRole('button', { name: 'New token' }))[0]);
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    await user.click(within(dialog).getByRole('button', { name: 'Create token' }));

    const name = within(dialog).getByLabelText('Token name');
    await waitFor(() => expect(name).toHaveFocus());
    expect(name).toHaveAccessibleDescription('Fill in this field.');
    expect(users.createPersonalToken).not.toHaveBeenCalled();
  });

  it('revokes a token after a confirmation', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Actions for old-cli' }));
    await user.click(await findFloating('menuitem', 'Revoke'));
    const confirm = await screen.findByRole('alertdialog');
    expect(within(confirm).getByText('Revoke old-cli?')).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Revoke' }));

    await waitFor(() => expect(users.revokePersonalToken).toHaveBeenCalledWith('old-cli'));
  });

  it('keeps the name of the token in the confirmation while it closes', async () => {
    setUp();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Actions for old-cli' }));
    await user.click(await findFloating('menuitem', 'Revoke'));
    const confirm = await screen.findByRole('alertdialog');

    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));

    expect(confirm).toHaveTextContent('Revoke old-cli?');
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });

  it('offers nothing to revoke on a revoked token', async () => {
    setUp({ tokens: [token('gone', 30, { revokedAt: at(-1) })] });

    expect(await screen.findByText('gone')).toBeInTheDocument();
    expect(screen.getByText(/Revoked on/)).toBeInTheDocument();
    const row = screen.getByText('gone').closest('tr') as HTMLElement;
    expect(within(row).queryByRole('button')).not.toBeInTheDocument();
    // An empty box keeps the place of the menu.
    expect(row.querySelector('[data-slot="row-actions"]')).toBeInTheDocument();
  });

  it('says that the server turned the tokens off, and offers no new one', async () => {
    setUp({ enabled: false });

    expect(await screen.findByText('Personal tokens are turned off on this server')).toBeVisible();
    expect(screen.getAllByText('Turned off').length).toBe(3);
    expect(screen.queryByRole('button', { name: 'New token' })).not.toBeInTheDocument();
  });

  it('says that this workspace turned the tokens off, and keeps the new token', async () => {
    setUp({ refusedWorkspaceIds: ['ws-1'] });

    expect(
      await screen.findByText('Personal tokens are turned off in this workspace'),
    ).toBeVisible();
    expect(screen.getByText(/An admin of acme turned them off/)).toBeInTheDocument();
    expect(screen.getByText('Expires in 62 days')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'New token' })[0]).toBeInTheDocument();
  });

  it('says nothing about another workspace that refuses the tokens', async () => {
    setUp({ refusedWorkspaceIds: ['ws-2'] });

    await screen.findByText('laptop-cli');
    expect(
      screen.queryByText('Personal tokens are turned off in this workspace'),
    ).not.toBeInTheDocument();
  });

  it('shows a compact error in the section, and keeps it in place while "Try again" runs', async () => {
    let answer!: (value: unknown) => void;
    const list = vi
      .fn()
      .mockRejectedValueOnce(new Error('down'))
      .mockReturnValueOnce(new Promise(resolve => (answer = resolve)));
    setUp({}, list);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('data-size', 'compact');

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('alert')).toBe(alert);
    expect(within(alert).getByRole('button', { name: 'Try again' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    answer({ tokens: TOKENS, enabled: true, refusedWorkspaceIds: [] });
    expect(await screen.findByText('laptop-cli')).toBeInTheDocument();
  });

  it('keeps the tokens when a refresh fails', async () => {
    const list = vi
      .fn()
      .mockResolvedValueOnce({ tokens: TOKENS, enabled: true, refusedWorkspaceIds: [] })
      .mockRejectedValue(new Error('down'));
    setUp({}, list);
    await screen.findByText('laptop-cli');

    await getQueryClient().refetchQueries();

    expect(list).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('laptop-cli')).toBeInTheDocument();
  });

  it('says so when there is no token yet', async () => {
    setUp({ tokens: [] });

    expect(await screen.findByText('No personal token yet.')).toBeInTheDocument();
  });

  it('offers "New token" in the empty list, and it opens the form of a token', async () => {
    setUp({ tokens: [] });
    const user = userEvent.setup();
    const empty = (await screen.findByText('No personal token yet.')).closest<HTMLElement>(
      '[data-slot="empty-state"]',
    )!;

    await user.click(within(empty).getByRole('button', { name: 'New token' }));

    expect(await screen.findByRole('dialog')).toHaveTextContent('Token name');
  });

  it('shows no "New token" in the empty list when the server turned the tokens off', async () => {
    setUp({ tokens: [], enabled: false });
    const empty = (await screen.findByText('No personal token yet.')).closest<HTMLElement>(
      '[data-slot="empty-state"]',
    )!;

    expect(within(empty).queryByRole('button')).not.toBeInTheDocument();
  });
});

const onAPhone = () => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: true,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
};

describe('PersonalTokensSection on a phone', () => {
  it('shows cards, not a table, with the same facts', async () => {
    onAPhone();
    setUp();

    expect(await screen.findByText('laptop-cli')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('Full · all projects')).toBeInTheDocument();
    expect(shapeBeside(screen.getByText('Expires in 5 days'))).toHaveAttribute(
      'data-state',
      'pending',
    );
    expect(screen.getByRole('button', { name: 'Actions for old-cli' })).toBeInTheDocument();
  });
});

describe('the end of the list', () => {
  it('opens the form of a new token', async () => {
    setUp();
    await expectAddRow('New token');

    await userEvent.click(addRow()!);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('is not there while the server has the tokens turned off', async () => {
    setUp({ enabled: false });
    expect(await screen.findByText('laptop-cli')).toBeInTheDocument();
    expect(addRow()).toBeNull();
  });
});

describe('`?add`, from the search bar', () => {
  const openFrom = (state: Record<string, unknown> = {}) => {
    const navigator = installTestNavigator({ pathname: '/acme/account/tokens', search: '?add' });
    setUp(state);
    teardown.push(navigator.restore);
    return navigator;
  };

  it('opens the form of a new token after the load, and takes the parameter away', async () => {
    const { navigate } = openFrom();

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(navigate).toHaveBeenCalledWith('/acme/account/tokens', { replace: true });
  });

  it('opens nothing while the server has the tokens turned off', async () => {
    openFrom({ enabled: false });

    expect(await screen.findByText('laptop-cli')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
