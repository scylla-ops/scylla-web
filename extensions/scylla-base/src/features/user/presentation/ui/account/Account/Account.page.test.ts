import { onlineManager } from '@tanstack/query-core';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type * as Login from '@base/features/login';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { toast } from 'svelte-sonner';
import { getQueryClient } from '@scylla/core-sdk';
import { installTestNavigator } from '@test/navigator.ts';
import { entersWith, leaves } from '@test/layout.ts';
import { focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { UserSessionEntity } from '@base/features/user/domain/entities/user-session.entity.ts';
import AccountPage from './Account.page.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const signOut = vi.fn();
vi.mock('@base/features/login', async importOriginal => ({
  ...(await importOriginal<typeof Login>()),
  signOut: () => signOut(),
}));

const me = {
  id: 'user-1',
  username: 'ada',
  displayName: 'Ada Lovelace',
  email: 'ada@example.com',
  isActive: true,
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
};

const recently = () => new Date(Date.now() - 60_000).toISOString();

const sessions: UserSessionEntity[] = [
  {
    id: 'session-1',
    createdAt: recently(),
    lastActiveAt: recently(),
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36',
    ipAddress: '203.0.113.7',
    current: true,
  },
  {
    id: 'session-2',
    createdAt: recently(),
    lastActiveAt: recently(),
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:131.0) Gecko/20100101 Firefox/131.0',
    ipAddress: '198.51.100.4',
    current: false,
  },
];

const refused = (message: string) => new ScyllaError(message, { code: 'FAILED_PRECONDITION' });

const serverInfo = {
  edition: 'enterprise',
  version: '0.7.0-rc.1+240da00',
  runnerImage: 'ghcr.io/scylla-ops/scylla-runner:0.7.0-rc.1',
  runnerProtocol: { min: 1, current: 2 },
};

let teardown: Array<() => void> = [];
let repository: Record<string, ReturnType<typeof vi.fn>>;
let getServerInfo: ReturnType<typeof vi.fn>;
let navigator: ReturnType<typeof installTestNavigator>;

const setUp = (
  section: string | undefined,
  overrides: Record<string, ReturnType<typeof vi.fn>> = {},
  workspaceSlug: string | null = 'acme-corp',
) => {
  repository = {
    getMe: vi.fn().mockResolvedValue(me),
    update: vi.fn().mockResolvedValue(me),
    changePassword: vi.fn().mockResolvedValue(undefined),
    revokeSessions: vi.fn().mockResolvedValue(2),
    listSessions: vi.fn().mockResolvedValue(sessions),
    revokeSession: vi.fn().mockResolvedValue(undefined),
    deleteAccount: vi.fn().mockResolvedValue(undefined),
    listSignInMethods: vi.fn().mockResolvedValue({ identities: [], hasPassword: true }),
    ...overrides,
  };
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({
      user: { userRepository: repository },
      apps: { appsRepository: { getServerInfo } },
    }),
  ];
  render(AccountPage, { workspaceSlug: workspaceSlug ?? undefined, section });
};

const section = (name: string) => screen.getByRole('region', { name });

beforeEach(() => {
  vi.clearAllMocks();
  getServerInfo = vi.fn().mockResolvedValue(serverInfo);
  localStorage.setItem('userId', 'user-1');
  navigator = installTestNavigator({ pathname: '/acme-corp/account/profile' });
});

afterEach(() => {
  teardown.forEach(restore => restore());
  navigator.restore();
  vi.unstubAllEnvs();
  localStorage.clear();
});

describe('AccountPage', () => {
  it('shapes the loading state as the page, with the cards of the profile', () => {
    setUp('profile', { getMe: vi.fn().mockReturnValue(new Promise(() => {})) });

    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    expect(screen.getAllByRole('status')).toHaveLength(1);
    // The two cards of the profile; their heights follow the width of the column.
    expect(skeleton).toHaveClass('@container');
    expect(skeleton.querySelectorAll('[data-part="account-skeleton-card"]')).toHaveLength(2);
    expect(document.querySelector('header [data-slot="skeleton"]')).toBeInTheDocument();
  });

  it('keeps the links on screen when the account comes: they do not fade in a second time', async () => {
    let answer!: (value: typeof me) => void;
    setUp(
      'profile',
      { getMe: vi.fn().mockReturnValue(new Promise(resolve => (answer = resolve))) },
      null,
    );
    const links = screen.getByRole('navigation', { name: 'Account settings' });

    answer(me);
    await screen.findByRole('heading', { level: 1, name: 'Ada Lovelace' });

    expect(screen.getByRole('navigation', { name: 'Account settings' })).toBe(links);
    expect(screen.queryByRole('status', { name: 'Loading…' })).not.toBeInTheDocument();
  });

  it('shows the links of the account while it loads, out of a workspace', () => {
    setUp('security', { getMe: vi.fn().mockReturnValue(new Promise(() => {})) }, null);

    expect(screen.getByRole('link', { name: 'Security' })).toHaveAttribute('aria-current', 'page');
    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    expect(skeleton.querySelectorAll('[data-part="account-skeleton-card"]')).toHaveLength(1);
  });

  it('keeps the load error on screen while "Try again" runs, then shows the account', async () => {
    let answer!: (value: typeof me) => void;
    const getMe = vi
      .fn()
      .mockRejectedValueOnce(new Error('down'))
      .mockReturnValueOnce(new Promise(resolve => (answer = resolve)));
    setUp('profile', { getMe });
    const alert = await screen.findByRole('alert');

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('alert')).toBe(alert);
    expect(within(alert).getByRole('button', { name: 'Try again' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    answer(me);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ada Lovelace' }),
    ).toBeInTheDocument();
  });

  it('shows who is signed in, from the account of the session', async () => {
    setUp('profile');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ada Lovelace' }),
    ).toBeInTheDocument();
    expect(repository.getMe).toHaveBeenCalled();
  });

  it('shows the email, the handle and the instance admin badge in the header', async () => {
    setUp('profile', { getMe: vi.fn().mockResolvedValue({ ...me, instanceAdmin: true }) });

    const header = (await screen.findByRole('heading', { level: 1 })).closest('header')!;
    expect(within(header).getByText('ada@example.com')).toBeInTheDocument();
    expect(within(header).getByText('@ada').closest('[data-slot="badge"]')).toBeInTheDocument();
    expect(await within(header).findByText('Instance admin')).toHaveAttribute('data-slot', 'badge');
  });

  it('opens the editor of the photo from the avatar of the header', async () => {
    setUp('security');
    const user = userEvent.setup();

    const avatar = await screen.findByRole('button', { name: 'Change your photo' });
    expect(avatar).toHaveClass('cursor-pointer');
    expect(avatar.querySelector('[data-kind]')).toHaveAttribute('data-kind', 'self');
    avatar.focus();
    await user.keyboard('{Enter}');

    const dialog = await screen.findByRole('dialog', { name: 'Profile photo' });
    expect(within(dialog).getByRole('button', { name: 'Free color' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('radio', { name: 'Image' }));
    expect(within(dialog).getByRole('button', { name: 'Upload an image' })).toBeInTheDocument();
  });

  it('shows no role badge for a user who is not an instance admin', async () => {
    setUp('profile');

    const header = (await screen.findByRole('heading', { level: 1 })).closest('header')!;
    expect(header.querySelectorAll('[data-slot="badge"]')).toHaveLength(1);
  });

  it('ends with a space above a floating button at the bottom right, in a workspace', async () => {
    setUp('profile');

    const heading = await screen.findByRole('heading', { level: 1 });
    const page = heading.closest('[data-part="account-page"]');
    expect(page).toHaveClass('pb-20');
  });

  it('keeps the header on an error, with "Account" as its title and no avatar', async () => {
    setUp('profile', { getMe: vi.fn().mockRejectedValue(new Error('down')) });

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Account' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change your photo' })).not.toBeInTheDocument();
  });

  it('has no nav of its own in a workspace: the second sidebar has the links', async () => {
    setUp('security');

    await screen.findByRole('region', { name: 'Password' });
    expect(screen.queryByRole('navigation', { name: 'Account settings' })).not.toBeInTheDocument();
  });

  it('links each entry of the nav to its page outside a workspace, and marks the current one', async () => {
    setUp('security', {}, null);

    const nav = await screen.findByRole('navigation', { name: 'Account settings' });
    const links = within(nav).getAllByRole('link');
    expect(links.map(link => [link.textContent?.trim(), link.getAttribute('href')])).toEqual([
      ['Profile', '/account/profile'],
      ['Appearance', '/account/appearance'],
      ['Security', '/account/security'],
      ['Tokens', '/account/tokens'],
      ['Privacy', '/account/privacy'],
      ['About', '/account/about'],
      ['Danger zone', '/account/danger-zone'],
    ]);
    expect(within(nav).getByRole('link', { current: 'page' })).toHaveTextContent('Security');
  });

  it('shows only the sections of the current page', async () => {
    setUp('security');

    await screen.findByRole('region', { name: 'Password' });
    expect(
      screen.getAllByRole('heading', { level: 2 }).map(heading => heading.textContent?.trim()),
    ).toEqual(['Email', 'Ways to sign in', 'Password', 'Sessions']);
  });

  it('sends an unknown section to the profile', async () => {
    setUp('billing');

    await waitFor(() =>
      expect(navigator.navigate).toHaveBeenCalledWith('../profile', { replace: true }),
    );
  });

  it('shows an error when the account cannot be read', async () => {
    setUp('profile', { getMe: vi.fn().mockRejectedValue(refused('down')) });

    expect(await screen.findByText('Error loading your account')).toBeInTheDocument();
  });

  it('keeps the page and what the user typed when a refetch of the account fails', async () => {
    setUp('profile');
    const username = await screen.findByLabelText('Username');
    await userEvent.clear(username);
    await userEvent.type(username, 'draft');

    repository.getMe.mockRejectedValue(refused('down'));
    await getQueryClient().refetchQueries({ type: 'active' });
    await new Promise(resolve => setTimeout(resolve, 20));

    expect(repository.getMe).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText('Username')).toHaveValue('draft');
  });

  describe('profile', () => {
    it('shows the email read-only, with the reason', async () => {
      setUp('profile');

      const email = await screen.findByLabelText('Email');
      expect(email).toHaveAttribute('readonly');
      expect(email).toHaveAccessibleDescription('Only an administrator can change it.');
      expect(screen.getByLabelText('Username')).toHaveAccessibleDescription(
        'A handle that other people see.',
      );
    });

    it('saves the changed fields only', async () => {
      setUp('profile');
      const user = userEvent.setup();

      const displayName = await screen.findByLabelText('Display name (optional)');
      await user.clear(displayName);
      await user.type(displayName, 'Ada King');
      await user.click(within(section('Profile')).getByRole('button', { name: 'Save' }));

      await waitFor(() =>
        expect(repository.update).toHaveBeenCalledWith({
          id: 'user-1',
          displayName: 'Ada King',
        }),
      );
    });

    it('calls nothing when nothing changed, and says so', async () => {
      setUp('profile');
      const user = userEvent.setup();

      await screen.findByLabelText('Display name (optional)');
      await user.click(within(section('Profile')).getByRole('button', { name: 'Save' }));

      expect(repository.update).not.toHaveBeenCalled();
      expect(toast.info).toHaveBeenCalledWith('No changes to save.', { id: 'no-changes' });
    });
  });

  it('shows the theme choice on the appearance page', async () => {
    setUp('appearance');

    const appearance = await screen.findByRole('region', { name: 'Appearance' });
    expect(within(appearance).getAllByRole('radio')).toHaveLength(3);
  });

  describe('password', () => {
    const changeFrom = async (current: string, next = 'new-password', confirmation = next) => {
      const user = userEvent.setup();
      await user.type(await screen.findByLabelText('Current password'), current);
      await user.type(screen.getByLabelText('New password'), next);
      await user.type(screen.getByLabelText('Confirm password'), confirmation);
      await user.click(screen.getByRole('button', { name: 'Change the password' }));
    };

    it('changes it, says the other sessions are out, and empties the form', async () => {
      setUp('security');

      await changeFrom('old-password');

      await waitFor(() =>
        expect(repository.changePassword).toHaveBeenCalledWith('old-password', 'new-password'),
      );
      await waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith(
          'Password changed. Your other sessions are signed out.',
        ),
      );
      await waitFor(() => expect(screen.getByLabelText('Current password')).toHaveValue(''));
    });

    it('shows the message of the server under the current password', async () => {
      setUp('security', {
        changePassword: vi.fn().mockRejectedValue(refused('Current password is incorrect')),
      });

      await changeFrom('wrong-password');

      await waitFor(() =>
        expect(screen.getByLabelText('Current password')).toHaveAccessibleDescription(
          'Current password is incorrect',
        ),
      );
      expect(toast.success).not.toHaveBeenCalled();
    });

    it('refuses a confirmation that differs, before any call', async () => {
      setUp('security');

      await changeFrom('old-password', 'new-password', 'other-password');

      expect(screen.getByText('The two passwords are not the same.')).toBeInTheDocument();
      expect(repository.changePassword).not.toHaveBeenCalled();
    });

    it('gives each field its autocomplete value', async () => {
      setUp('security');

      expect(await screen.findByLabelText('Current password')).toHaveAttribute(
        'autocomplete',
        'current-password',
      );
      expect(screen.getByLabelText('New password')).toHaveAttribute('autocomplete', 'new-password');
    });

    describe('with sign-in methods that did not load', () => {
      const refusedMethods = new ScyllaError('nope', { code: 'PERMISSION_DENIED' });

      it('has no form, and says why, with a retry', async () => {
        setUp('security', { listSignInMethods: vi.fn().mockRejectedValue(refusedMethods) });
        await screen.findByRole('region', { name: 'Password' });

        const alert = await within(section('Password')).findByRole('alert');

        expect(alert).toHaveAttribute('data-size', 'compact');
        expect(within(alert).getByText('The ways to sign in did not load')).toBeInTheDocument();
        expect(within(alert).getByText(refusedMethods.userMessage())).toBeInTheDocument();
        expect(screen.queryByLabelText('Current password')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('New password')).not.toBeInTheDocument();
        // It does not say that the account has no password.
        expect(
          within(section('Password')).queryByText(/You sign in with a provider/),
        ).not.toBeInTheDocument();
      });

      it('asks one time for the two sections, then shows the form of the account', async () => {
        let answer!: (value: unknown) => void;
        const listSignInMethods = vi.fn().mockRejectedValue(new Error('raw text'));
        setUp('security', { listSignInMethods });
        await screen.findByRole('region', { name: 'Password' });
        const alert = await within(section('Password')).findByRole('alert');
        expect(
          within(alert).getByText('This page cannot tell if your account has a password.'),
        ).toBeInTheDocument();
        const calls = listSignInMethods.mock.calls.length;
        listSignInMethods.mockReturnValueOnce(new Promise(resolve => (answer = resolve)));

        await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
        expect(within(section('Password')).getByRole('alert')).toBe(alert);
        expect(within(section('Ways to sign in')).getByRole('alert')).toBeInTheDocument();
        expect(listSignInMethods).toHaveBeenCalledTimes(calls + 1);
        vi.mocked(Element.prototype.animate).mockClear();
        answer({ identities: [], hasPassword: false });

        const field = await screen.findByLabelText('New password');
        expect(screen.queryByLabelText('Current password')).not.toBeInTheDocument();
        expect(leaves(alert)).toBe(true);
        expect(entersWith(field)).toBe(true);
      });

      it('asks for no password to delete the account', async () => {
        setUp('danger-zone', { listSignInMethods: vi.fn().mockRejectedValue(refusedMethods) });
        const zone = await screen.findByRole('region', { name: 'Delete my account' });
        await userEvent.click(within(zone).getByRole('button', { name: 'Delete my account' }));
        const dialog = await screen.findByRole('dialog');

        const alert = await within(dialog).findByRole('alert');

        expect(within(alert).getByText('The ways to sign in did not load')).toBeInTheDocument();
        expect(within(dialog).queryByLabelText('Password')).not.toBeInTheDocument();
      });
    });

    it('sets a first password with no current password, for an account made with a provider', async () => {
      let hasPassword = false;
      setUp('security', {
        listSignInMethods: vi.fn(() => Promise.resolve({ identities: [], hasPassword })),
        changePassword: vi.fn(() => {
          hasPassword = true;
          return Promise.resolve();
        }),
      });
      const user = userEvent.setup();

      await user.type(await screen.findByLabelText('New password'), 'new-password');
      expect(screen.queryByLabelText('Current password')).not.toBeInTheDocument();
      expect(
        within(section('Password')).getByText(
          'You sign in with a provider. Set a password to also sign in with your email. This signs out your other sessions.',
        ),
      ).toBeInTheDocument();
      await user.type(screen.getByLabelText('Confirm password'), 'new-password');
      await user.click(screen.getByRole('button', { name: 'Set a password' }));

      await waitFor(() =>
        expect(repository.changePassword).toHaveBeenCalledWith('', 'new-password'),
      );
      await waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith(
          'Password set. Your other sessions are signed out.',
        ),
      );
      // The account has a password now: a next change needs it.
      expect(await screen.findByLabelText('Current password')).toHaveValue('');
      expect(screen.getByRole('button', { name: 'Change the password' })).toBeInTheDocument();
    });
  });

  describe('sessions', () => {
    it('lists the sessions, marks the current one and gives it no sign-out button', async () => {
      setUp('security');

      const list = await screen.findByRole('region', { name: 'Sessions' });
      expect(await within(list).findByText('Chrome on macOS')).toBeInTheDocument();
      expect(within(list).getByText('This session')).toBeInTheDocument();
      expect(within(list).getByText('Firefox on Windows')).toBeInTheDocument();
      expect(within(list).getByText('198.51.100.4 · Active now')).toBeInTheDocument();
      expect(
        within(list).queryByRole('button', { name: 'Sign out Chrome on macOS' }),
      ).not.toBeInTheDocument();
      expect(
        within(list).getByRole('button', { name: 'Sign out Firefox on Windows' }),
      ).toBeInTheDocument();
      expect(repository.listSessions).toHaveBeenCalledWith('user-1');
    });

    it('signs out one other session, then reads the list again', async () => {
      setUp('security');
      const user = userEvent.setup();

      await user.click(await screen.findByRole('button', { name: 'Sign out Firefox on Windows' }));

      await waitFor(() =>
        expect(repository.revokeSession).toHaveBeenCalledWith('user-1', 'session-2'),
      );
      await waitFor(() => expect(repository.listSessions).toHaveBeenCalledTimes(2));
      expect(signOut).not.toHaveBeenCalled();
    });

    it('signs out the other sessions, tells how many, and reads the list again', async () => {
      setUp('security');
      const user = userEvent.setup();

      await user.click(await screen.findByRole('button', { name: 'Sign out everywhere else' }));

      await waitFor(() => expect(repository.revokeSessions).toHaveBeenCalledWith('user-1'));
      await waitFor(() => expect(toast.success).toHaveBeenCalledWith('2 sessions signed out.'));
      await waitFor(() => expect(repository.listSessions).toHaveBeenCalledTimes(2));
    });

    it('says when no session is active', async () => {
      setUp('security', { listSessions: vi.fn().mockResolvedValue([]) });

      const list = await screen.findByRole('region', { name: 'Sessions' });
      expect(await within(list).findByText('No active session.')).toBeInTheDocument();
    });

    it('keeps the sessions when a refresh fails', async () => {
      setUp('security');
      const list = await screen.findByRole('region', { name: 'Sessions' });
      const row = await within(list).findByText('Chrome on macOS');
      repository.listSessions.mockRejectedValue(new ScyllaError('Failed.', { code: 'UNAVAILABLE' }));

      await getQueryClient().refetchQueries();

      expect(repository.listSessions).toHaveBeenCalledTimes(2);
      expect(within(list).queryByText('Error loading the sessions')).not.toBeInTheDocument();
      expect(within(list).getByText('Chrome on macOS')).toBe(row);
    });

    it('shows an error when the sessions cannot be read', async () => {
      setUp('security', { listSessions: vi.fn().mockRejectedValue(refused('down')) });

      const list = await screen.findByRole('region', { name: 'Sessions' });
      expect(await within(list).findByText('Error loading the sessions')).toBeInTheDocument();
    });

    it('keeps the error while "Try again" runs, then shows the sessions', async () => {
      setUp('security', { listSessions: vi.fn().mockRejectedValue(refused('down')) });
      const list = await screen.findByRole('region', { name: 'Sessions' });
      const alert = await within(list).findByRole('alert');
      let arrive: (value: unknown) => void = () => undefined;
      repository.listSessions.mockReturnValue(new Promise(resolve => (arrive = resolve)));

      await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

      expect(within(list).getByRole('alert')).toBe(alert);
      arrive(sessions);
      expect(await within(list).findByText('Chrome on macOS')).toBeInTheDocument();
    });

    it('does not say that no session is active while the read waits for the network', async () => {
      setUp('security');
      const list = await screen.findByRole('region', { name: 'Sessions' });
      await within(list).findByText('Chrome on macOS');
      onlineManager.setOnline(false);

      try {
        void getQueryClient().resetQueries({ queryKey: ['user-sessions'] });

        await waitFor(() =>
          expect(list.querySelector('[data-slot="skeleton"]')).toBeInTheDocument(),
        );
        expect(within(list).queryByText('No active session.')).not.toBeInTheDocument();
      } finally {
        onlineManager.setOnline(true);
      }
    });
  });

  it('shows the export of the data, the privacy policy and the cookies on the privacy page', async () => {
    setUp('privacy');

    await screen.findByRole('region', { name: 'Your data' });
    expect(section('Your data')).toHaveTextContent('No export yet');
    expect(section('Privacy policy')).toBeInTheDocument();
    expect(section('Cookies and storage')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Versions' })).not.toBeInTheDocument();
  });

  describe('about', () => {
    /** Each fact of the card: its label, and the text of its badge. */
    const facts = (region: HTMLElement) =>
      within(region)
        .getAllByRole('term')
        .map(term => {
          const badge = term.nextElementSibling?.querySelector('[data-slot="badge"]');
          return [term.textContent?.trim(), badge?.textContent?.trim()];
        });

    it('shows the edition, the version of the web app and the version of the server', async () => {
      vi.stubEnv('SCYLLA_WEB_VERSION', '0.7.0-rc.1+9c4e2b7');
      setUp('about');

      const versions = await screen.findByRole('region', { name: 'Versions' });
      await within(versions).findByText('0.7.0-rc.1+240da00');
      expect(facts(versions)).toEqual([
        ['Edition', 'enterprise'],
        ['Web app', '0.7.0-rc.1+9c4e2b7'],
        ['Server', '0.7.0-rc.1+240da00'],
      ]);
    });

    it('shows a dash for what the server does not tell', async () => {
      vi.stubEnv('SCYLLA_WEB_VERSION', '0.7.0-rc.1+dev');
      getServerInfo.mockRejectedValue(new ScyllaError('down', { code: 'UNAVAILABLE' }));
      setUp('about');

      const versions = await screen.findByRole('region', { name: 'Versions' });
      await waitFor(() => expect(getServerInfo).toHaveBeenCalled());
      expect(facts(versions)).toEqual([
        ['Edition', '–'],
        ['Web app', '0.7.0-rc.1+dev'],
        ['Server', '–'],
      ]);
    });
  });

  describe('deletion', () => {
    const confirmWith = async (password: string) => {
      const user = userEvent.setup();
      const zone = await screen.findByRole('region', { name: 'Delete my account' });
      await user.click(within(zone).getByRole('button', { name: 'Delete my account' }));
      const dialog = await screen.findByRole('dialog');
      await focusSettled();
      await user.type(await within(dialog).findByLabelText('Password'), password);
      await user.click(within(dialog).getByRole('button', { name: 'Delete my account' }));
      return dialog;
    };

    it('asks for the password, deletes the account and signs out', async () => {
      setUp('danger-zone');

      await confirmWith('my-password');

      await waitFor(() => expect(repository.deleteAccount).toHaveBeenCalledWith('my-password'));
      await waitFor(() => expect(signOut).toHaveBeenCalled());
    });

    it('shows the refusal of the server in the dialog, and stays signed in', async () => {
      setUp('danger-zone', {
        deleteAccount: vi
          .fn()
          .mockRejectedValue(refused('Appoint another admin of Acme Corp first')),
      });

      const dialog = await confirmWith('my-password');

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Appoint another admin of Acme Corp first',
      );
      expect(signOut).not.toHaveBeenCalled();
    });
  });
});
