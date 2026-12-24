import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { toast } from 'svelte-sonner';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { getQueryClient } from '@scylla/core-sdk';
import { installTestNavigator } from '@test/navigator.ts';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { userCrumbName } from '@base/features/user/presentation/user-crumb.state.svelte.ts';
import UserDetailPage from './UserDetail.page.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const me = { id: 'admin-1', username: 'root', isActive: true, updatedAt: '' };

const grace = {
  id: 'user-2',
  username: 'grace',
  displayName: 'Grace Hopper',
  email: 'grace@example.com',
  isActive: true,
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
};

const recently = new Date(Date.now() - 60_000).toISOString();

const sessions = [
  {
    id: 'session-a',
    createdAt: recently,
    lastActiveAt: recently,
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36',
    ipAddress: '203.0.113.7',
    current: false,
  },
  {
    id: 'session-b',
    createdAt: recently,
    lastActiveAt: recently,
    userAgent: 'grpc-python/1.66.1',
    ipAddress: '',
    current: false,
  },
];

let teardown: Array<() => void> = [];
let repository: Record<string, ReturnType<typeof vi.fn>>;
let navigator: ReturnType<typeof installTestNavigator>;

const holding = (permissions: Permission[]) =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        { scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'restricted', permissions } },
      ],
    },
  });

const ADMIN = [
  Permission.READ_USER,
  Permission.UPDATE_USER,
  Permission.CREATE_USER,
  Permission.DELETE_USER,
];

const setUp = (
  { userId = 'user-2', permissions = ADMIN }: { userId?: string; permissions?: Permission[] } = {},
  overrides: Record<string, ReturnType<typeof vi.fn>> = {},
) => {
  holding(permissions);
  repository = {
    getMe: vi.fn().mockResolvedValue(me),
    getById: vi.fn().mockResolvedValue(grace),
    update: vi.fn().mockResolvedValue(grace),
    sendPasswordReset: vi.fn().mockResolvedValue('mail'),
    revokeSessions: vi.fn().mockResolvedValue(1),
    listSessions: vi.fn().mockResolvedValue(sessions),
    revokeSession: vi.fn().mockResolvedValue(undefined),
    setActive: vi.fn().mockResolvedValue({ ...grace, isActive: false }),
    delete: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
  const cache = withQueryClient();
  teardown = [cache.restore, withRegistry({ user: { userRepository: repository } })];
  return render(UserDetailPage, { userId });
};

beforeEach(() => {
  vi.clearAllMocks();
  navigator = installTestNavigator({ pathname: '/admin/users/user-2' });
  contextStore.setState({ workspace: { id: 'org-1', name: 'Acme', slug: null } });
});

afterEach(() => {
  teardown.forEach(restore => restore());
  navigator.restore();
  permissionsStore.setState({ permissions: null });
});

describe('UserDetailPage', () => {
  it('shapes the loading state as the page: the profile and the sessions, under the header', () => {
    setUp({}, { getById: vi.fn().mockReturnValue(new Promise(() => {})) });

    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(document.querySelector('[data-slot="page-header"]')).not.toContainElement(skeleton);
    // The profile and the sessions; their heights follow the width of the page.
    expect(skeleton).toHaveClass('@container');
    expect(skeleton.querySelectorAll('[data-part="user-skeleton-card"]')).toHaveLength(2);
  });

  it('shows no "User" title while the permissions load: the read of the user waits for them', async () => {
    setUp();
    permissionsStore.setState({ permissions: null });
    await waitFor(() => expect(repository.getMe).toHaveBeenCalled());

    const header = document.querySelector('[data-slot="page-header"]');
    await waitFor(() => expect(header?.querySelector('[data-slot="skeleton"]')).not.toBeNull());
    expect(header?.querySelector('h1')).toBeNull();
  });

  it('fades the page in one time when the user comes', async () => {
    let answer!: (value: typeof grace) => void;
    setUp({}, { getById: vi.fn().mockReturnValue(new Promise(resolve => (answer = resolve))) });
    vi.mocked(Element.prototype.animate).mockClear();

    answer(grace);
    const profile = await screen.findByRole('heading', { name: 'Profile' });

    // One box around the content fades in: not zero, and not a second one inside it.
    await waitFor(() => {
      const animated = vi.mocked(Element.prototype.animate).mock.contexts as Element[];
      expect(animated.filter(element => element.contains(profile))).toHaveLength(1);
      // The header has no motion.
      expect(animated.filter(element => element.querySelector('h1'))).toHaveLength(0);
    });
  });

  it('names the user in the trail of the top bar, and forgets the name when it leaves', async () => {
    const { unmount } = setUp();

    await waitFor(() => expect(userCrumbName()).toBe('Grace Hopper'));
    unmount();
    expect(userCrumbName()).toBeUndefined();
  });

  it('shows the identity, the status, the creation date and the id to copy', async () => {
    setUp();

    expect((await screen.findAllByText('Grace Hopper')).length).toBeGreaterThan(0);
    expect(screen.getByText('grace@example.com')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText(/^Created on /)).toBeInTheDocument();
    expect(screen.getByText('user-2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy the user ID' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Grace Hopper' })).toBeInTheDocument();
    expect(screen.getByText('@grace')).toBeInTheDocument();
  });

  it('sends the own id to the account page of the active workspace', async () => {
    setUp({ userId: 'admin-1' });

    await waitFor(() =>
      expect(navigator.navigate).toHaveBeenCalledWith('/acme/account', { replace: true }),
    );
  });

  it('sends the own id to the account page with no workspace when none is active', async () => {
    contextStore.setState({ workspace: { id: null, name: null, slug: null } });
    setUp({ userId: 'admin-1' });

    await waitFor(() =>
      expect(navigator.navigate).toHaveBeenCalledWith('/account', { replace: true }),
    );
  });

  it('sends the own id to the account page also without READ_USER, as an old link does', async () => {
    setUp({ userId: 'admin-1', permissions: [] });

    await waitFor(() =>
      expect(navigator.navigate).toHaveBeenCalledWith('/acme/account', { replace: true }),
    );
    expect(screen.queryByText("You don't have the permission")).not.toBeInTheDocument();
  });

  it('refuses the page of another user without READ_USER, and reads nothing', async () => {
    setUp({ permissions: [] });

    expect(await screen.findByText("You don't have the permission")).toBeInTheDocument();
    expect(repository.getById).not.toHaveBeenCalled();
    expect(repository.listSessions).not.toHaveBeenCalled();
  });

  it('lets an administrator who may create users change the email', async () => {
    setUp();
    const user = userEvent.setup();

    const email = await screen.findByLabelText('Email');
    expect(email).not.toHaveAttribute('readonly');
    await user.clear(email);
    await user.type(email, 'grace@navy.mil');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(repository.update).toHaveBeenCalledWith({ id: 'user-2', email: 'grace@navy.mil' }),
    );
  });

  it('keeps the email read-only without createUser', async () => {
    setUp({ permissions: [Permission.READ_USER, Permission.UPDATE_USER] });

    expect(await screen.findByLabelText('Email')).toHaveAttribute('readonly');
  });

  it('shows the profile read-only and hides every action of a reader', async () => {
    setUp({ permissions: [Permission.READ_USER] });

    expect(await screen.findByLabelText('Username')).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Security' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete user' })).not.toBeInTheDocument();
  });

  describe('sessions', () => {
    it('comes before the security', async () => {
      setUp();

      const sessionsSection = await screen.findByRole('region', { name: 'Sessions' });
      const security = screen.getByRole('region', { name: 'Security' });

      expect(
        sessionsSection.compareDocumentPosition(security) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        within(security).queryByRole('button', { name: 'Sign out everywhere' }),
      ).not.toBeInTheDocument();
      expect(
        within(security).getByRole('button', { name: 'Send a reset link' }),
      ).toBeInTheDocument();
    });

    it('lists the sessions of the user, read with the page', async () => {
      setUp();

      const list = await screen.findByRole('region', { name: 'Sessions' });
      expect(await within(list).findByText('Chrome on macOS')).toBeInTheDocument();
      expect(within(list).getByText('gRPC Python')).toBeInTheDocument();
      expect(within(list).getByText('API client · Active now')).toBeInTheDocument();
      expect(within(list).queryByText('This session')).not.toBeInTheDocument();
      expect(repository.listSessions).toHaveBeenCalledWith('user-2');
    });

    it('offers no sign-out of one session of another user: the server revokes them all', async () => {
      setUp();

      await screen.findByText('gRPC Python');
      expect(
        screen.queryByRole('button', { name: 'Sign out gRPC Python' }),
      ).not.toBeInTheDocument();
    });

    it('shows the sessions to a reader, with no sign-out button', async () => {
      setUp({ permissions: [Permission.READ_USER] });

      const list = await screen.findByRole('region', { name: 'Sessions' });
      expect(await within(list).findByText('Chrome on macOS')).toBeInTheDocument();
      expect(within(list).queryByRole('button')).not.toBeInTheDocument();
    });

    it('reads no session without READ_USER', async () => {
      setUp({ permissions: [] });

      await screen.findByText("You don't have the permission");
      expect(repository.listSessions).not.toHaveBeenCalled();
    });

    it('says when the user has no active session', async () => {
      setUp({}, { listSessions: vi.fn().mockResolvedValue([]) });

      const list = await screen.findByRole('region', { name: 'Sessions' });
      expect(await within(list).findByText('No active session.')).toBeInTheDocument();
    });

    it('shows an error when the sessions cannot be read', async () => {
      setUp(
        {},
        {
          listSessions: vi
            .fn()
            .mockRejectedValue(new ScyllaError('Failed.', { code: 'UNAVAILABLE' })),
        },
      );

      const list = await screen.findByRole('region', { name: 'Sessions' });
      expect(await within(list).findByText("We couldn't load the sessions")).toBeInTheDocument();
    });
  });

  it('says where a reset link went by mail', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Send a reset link' }));

    await waitFor(() => expect(repository.sendPasswordReset).toHaveBeenCalledWith('user-2'));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('A reset link was sent to grace@example.com.'),
    );
  });

  it('says when the reset link is in the server log', async () => {
    setUp({}, { sendPasswordReset: vi.fn().mockResolvedValue('server-log') });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Send a reset link' }));

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('The reset link is in the server log.'),
    );
  });

  it('signs the user out everywhere from the sessions, tells how many, and reads them again', async () => {
    setUp();
    const user = userEvent.setup();

    const list = await screen.findByRole('region', { name: 'Sessions' });
    await user.click(within(list).getByRole('button', { name: 'Sign out everywhere' }));

    await waitFor(() => expect(repository.revokeSessions).toHaveBeenCalledWith('user-2'));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('1 session signed out.'));
    await waitFor(() => expect(repository.listSessions).toHaveBeenCalledTimes(2));
  });

  it('deactivates the account after a confirmation that says what it does', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Deactivate account' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Deactivate this account?');
    expect(dialog).toHaveTextContent('signed out everywhere and cannot sign in');
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }));

    await waitFor(() => expect(repository.setActive).toHaveBeenCalledWith('user-2', false));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Account deactivated'));
  });

  it('offers to reactivate a deactivated account', async () => {
    setUp({}, { getById: vi.fn().mockResolvedValue({ ...grace, isActive: false }) });
    const user = userEvent.setup();

    expect(await screen.findByText('Deactivated')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reactivate account' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Reactivate' }),
    );

    await waitFor(() => expect(repository.setActive).toHaveBeenCalledWith('user-2', true));
  });

  it('deletes the user after a confirmation, then goes back to the list', async () => {
    setUp();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Delete user' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete user' }),
    );

    await waitFor(() => expect(repository.delete).toHaveBeenCalledWith('user-2'));
    await waitFor(() => expect(navigator.navigate).toHaveBeenCalledWith('..', undefined));
  });

  it('keeps the page, its sessions and the email that is not saved when a refresh fails', async () => {
    setUp();
    const title = await screen.findByRole('heading', { level: 1, name: 'Grace Hopper' });
    const email = await screen.findByLabelText('Email');
    await userEvent.type(email, '.uk');
    await screen.findByText('Chrome on macOS');
    repository.listSessions.mockRejectedValue(new ScyllaError('Failed.', { code: 'UNAVAILABLE' }));
    repository.getById.mockRejectedValue(new ScyllaError('Failed.', { code: 'UNAVAILABLE' }));

    await getQueryClient().refetchQueries();

    expect(repository.getById).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Grace Hopper' })).toBe(title);
    expect(screen.getByLabelText('Email')).toHaveValue('grace@example.com.uk');
    expect(screen.getByText('Chrome on macOS')).toBeInTheDocument();
  });

  it('shows an error when the user cannot be read', async () => {
    setUp(
      {},
      {
        getById: vi.fn().mockRejectedValue(new ScyllaError('Failed.', { code: 'UNAVAILABLE' })),
      },
    );

    expect(await screen.findByText("We couldn't load the user")).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'User' })).toBeInTheDocument();
  });

  it('keeps the same error state, with a busy button and no skeleton, while "Try again" runs', async () => {
    let answer!: (value: typeof grace) => void;
    const getById = vi
      .fn()
      .mockRejectedValueOnce(new ScyllaError('Failed.', { code: 'UNAVAILABLE' }))
      .mockReturnValueOnce(new Promise(resolve => (answer = resolve)));
    const { container } = setUp({}, { getById });
    const alert = await screen.findByRole('alert');

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('alert')).toBe(alert);
    expect(within(alert).getByRole('button', { name: 'Try again' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(container.querySelector('[data-slot="skeleton"]')).toBeNull();
    answer(grace);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Grace Hopper' }),
    ).toBeInTheDocument();
    expect(getById).toHaveBeenCalledTimes(2);
  });

  it('offers no "Try again" when the page has no user to read: a new try gives the same answer', async () => {
    setUp({ userId: '' });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("We couldn't load the user");
    expect(within(alert).queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    expect(repository.getById).not.toHaveBeenCalled();
  });
});
