import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { render, withRegistry, withQueryClient } from '@test/render.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { toast } from '@scylla/ui/utils';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { LoginRepository } from '@base/features/login/domain/repository/login.repository.ts';
import { loginPath } from '@base/features/login/presentation/mappers/return-path.mapper.ts';
import {
  legalDocument,
  legalInfo,
  termsToAcceptAt,
  withLegalInfo,
} from '../../__test__/legal-info.fixture.ts';
import { arrival } from '../ArrivalOverlay/arrival.state.svelte.ts';
import { knownAddress } from '../known-address.state.svelte.ts';
import LoginPage from './Login.page.svelte';

const makeFakeRepository = (overrides: Partial<LoginRepository> = {}) => {
  const login = overrides.login ?? vi.fn().mockResolvedValue(undefined);
  const repository: LoginRepository = {
    login,
    requestPasswordReset: vi.fn(),
    resetPassword: vi.fn(),
    listSignInMethods: vi.fn().mockResolvedValue({ providers: [], signUpMode: 'closed' }),
    signUp: vi.fn(),
    pendingLink: vi.fn(),
    linkPendingIdentity: vi.fn(),
    verifyEmail: vi.fn(),
    resendVerificationEmail: vi.fn().mockResolvedValue(undefined),
    termsStatus: vi.fn(),
    acceptTerms: vi.fn(),
    ...overrides,
  };
  return { repository, login };
};

let teardown: Array<() => void> = [];
let testNavigator: ReturnType<typeof installTestNavigator>;

const setUp = (repository: LoginRepository) => {
  const cache = withQueryClient();
  const restoreRegistry = withRegistry({ login: { loginRepository: repository } });
  testNavigator = installTestNavigator();
  teardown = [cache.restore, restoreRegistry, testNavigator.restore];
};

beforeEach(() => {
  teardown = [];
});

afterEach(() => {
  arrival.reset();
  knownAddress.forget();
  teardown.forEach(restore => restore());
  history.replaceState(null, '', '/');
});

const signIn = async (identifier = 'ravenne', password = 'hunter2') => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Email or username'), identifier);
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
};

const signInButton = () => screen.getByRole('button', { name: 'Sign in' });

describe('LoginPage', () => {
  it('signs in with the typed credentials and redirects to the root, replacing history', async () => {
    const { repository, login } = makeFakeRepository();
    setUp(repository);
    render(LoginPage);

    await signIn();

    await waitFor(() => expect(login).toHaveBeenCalledWith('ravenne', 'hunter2'));
    await waitFor(() =>
      expect(testNavigator.navigate).toHaveBeenCalledWith('/', { replace: true }),
    );
  });

  it('signs in with the password only when the address is known, then forgets the address', async () => {
    const login = vi
      .fn()
      .mockRejectedValueOnce(new ScyllaError('bad credentials', { code: 'INVALID_CREDENTIALS' }))
      .mockResolvedValue(undefined);
    setUp(makeFakeRepository({ login }).repository);
    knownAddress.remember('ada@example.com');
    render(LoginPage);

    await userEvent.type(screen.getByLabelText('Password'), 'hunter22');
    await userEvent.click(signInButton());
    await waitFor(() => expect(signInButton()).not.toHaveAttribute('aria-disabled'));
    expect(screen.getByLabelText('Email or username')).toHaveValue('ada@example.com');
    expect(knownAddress.value).toBe('ada@example.com');

    await userEvent.click(signInButton());

    await waitFor(() => expect(testNavigator.navigate).toHaveBeenCalled());
    expect(login).toHaveBeenLastCalledWith('ada@example.com', 'hunter22');
    expect(knownAddress.value).toBeUndefined();
  });

  it('stays on the page when the credentials are refused', async () => {
    const error = new ScyllaError('bad credentials', { code: 'INVALID_CREDENTIALS' });
    const { repository } = makeFakeRepository({
      login: vi.fn().mockRejectedValue(error),
    });
    setUp(repository);
    render(LoginPage);

    await signIn('ravenne', 'wrong');

    await waitFor(() => expect(signInButton()).not.toHaveAttribute('aria-disabled'));
    expect(testNavigator.navigate).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Email or username')).toBeInTheDocument();
  });

  it('removes the message of a refusal at the next try', async () => {
    const login = vi
      .fn()
      .mockRejectedValueOnce(new ScyllaError('bad credentials', { code: 'INVALID_CREDENTIALS' }))
      .mockResolvedValue(undefined);
    setUp(makeFakeRepository({ login }).repository);
    render(LoginPage);
    await signIn('ravenne', 'wrong');
    await waitFor(() => expect(signInButton()).not.toHaveAttribute('aria-disabled'));
    // What the global handler of the shell does with the refusal.
    toast.error('Invalid credentials');

    await userEvent.click(signInButton());

    await waitFor(() => expect(testNavigator.navigate).toHaveBeenCalled());
    expect(toast.getActiveToasts()).toEqual([]);
  });

  describe('an account that waits for the check of its email', () => {
    const notVerified = new ScyllaError('verify your email first', {
      code: 'FAILED_PRECONDITION',
      reason: 'EMAIL_NOT_VERIFIED',
    });
    const withSender = {
      login: vi.fn().mockRejectedValue(notVerified),
      listSignInMethods: vi.fn().mockResolvedValue({
        providers: [],
        signUpMode: 'closed',
        mailSender: 'no-reply@scylla.example',
      }),
    };

    it('says that the email is not verified, names the sender, and stays on the page', async () => {
      setUp(makeFakeRepository(withSender).repository);
      render(LoginPage);

      await signIn('ada@example.com', 'hunter22');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Your email address is not verified yet.',
      );
      expect(
        await screen.findByText(
          'The mail comes from no-reply@scylla.example. Not in your inbox? Look in your spam or junk folder.',
        ),
      ).toBeInTheDocument();
      expect(signInButton()).not.toHaveAttribute('aria-disabled');
      expect(testNavigator.navigate).not.toHaveBeenCalled();
      expect(arrival.phase).toBe('idle');
    });

    it('sends the link again to the email of the sign-in', async () => {
      const { repository } = makeFakeRepository(withSender);
      setUp(repository);
      render(LoginPage);
      await signIn(' ada@example.com', 'hunter22');

      await userEvent.click(await screen.findByRole('button', { name: 'Send the link again' }));

      await waitFor(() =>
        expect(repository.resendVerificationEmail).toHaveBeenCalledWith('ada@example.com'),
      );
      expect(await screen.findByRole('status')).toHaveTextContent(
        'We sent a new link to ada@example.com.',
      );
    });
  });

  it('keeps the form disabled under the arrival once sign-in succeeds', async () => {
    const { repository } = makeFakeRepository();
    setUp(repository);
    render(LoginPage);

    await signIn();

    await waitFor(() => expect(arrival.phase).not.toBe('idle'));
    expect(signInButton()).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByLabelText('Password')).toBeDisabled();
  });

  describe('the dots of the mark in the panel', () => {
    const mark = () => document.querySelector('[data-slot="logo-mark"]');

    it('turn grey while the request runs, and light when it succeeds', async () => {
      let accept: () => void = () => undefined;
      const login = vi.fn(
        () => new Promise<void>(resolve => (accept = () => resolve(undefined))),
      );
      setUp(makeFakeRepository({ login }).repository);
      render(LoginPage);
      expect(mark()).toHaveAttribute('data-state', 'idle');

      await signIn();

      await waitFor(() => expect(mark()).toHaveAttribute('data-state', 'waiting'));
      accept();
      await waitFor(() => expect(mark()).toHaveAttribute('data-state', 'lit'));
    });

    it('turn grey when the tab leaves for a provider, and keep its return path', async () => {
      setUp(
        makeFakeRepository({
          listSignInMethods: vi.fn().mockResolvedValue({
            providers: [{ slug: 'github', displayName: 'GitHub', kind: 'github' }],
            signUpMode: 'closed',
          }),
        }).repository,
      );
      history.replaceState(null, '', loginPath('/acme/projects'));
      render(LoginPage);
      const stayHere = (event: Event) => event.preventDefault();
      window.addEventListener('click', stayHere);
      teardown.push(() => {
        window.removeEventListener('click', stayHere);
        sessionStorage.clear();
      });

      await userEvent.click(await screen.findByRole('link', { name: 'Continue with GitHub' }));

      await waitFor(() => expect(mark()).toHaveAttribute('data-state', 'waiting'));
      expect(sessionStorage.getItem('scylla.sign-in-arrival')).toContain('"to":"/acme/projects"');
    });

    it('go back to idle when the credentials are refused', async () => {
      const error = new ScyllaError('bad credentials', { code: 'INVALID_CREDENTIALS' });
      setUp(makeFakeRepository({ login: vi.fn().mockRejectedValue(error) }).repository);
      render(LoginPage);

      await signIn('ravenne', 'wrong');

      await waitFor(() => expect(mark()).toHaveAttribute('data-state', 'idle'));
      expect(signInButton()).not.toHaveAttribute('aria-disabled');
      expect(arrival.phase).toBe('idle');
    });
  });

  it('goes back to the return path after the sign-in, with its fragment', async () => {
    history.replaceState(null, '', loginPath('/invite#token=abc'));
    const { repository } = makeFakeRepository();
    setUp(repository);
    render(LoginPage);

    await signIn();

    await waitFor(() =>
      expect(testNavigator.navigate).toHaveBeenCalledWith('/invite#token=abc', { replace: true }),
    );
  });

  it.each([
    ['another host', '//evil.example/invite'],
    ['an absolute URL', 'https://evil.example'],
    ['a javascript: URL', 'javascript:alert(1)'],
  ])('goes to the root, not to a return path to %s', async (_case, next) => {
    history.replaceState(null, '', loginPath(next));
    const { repository } = makeFakeRepository();
    setUp(repository);
    render(LoginPage);

    await signIn();

    await waitFor(() =>
      expect(testNavigator.navigate).toHaveBeenCalledWith('/', { replace: true }),
    );
  });

  it('is titled "Sign in"', () => {
    const { repository } = makeFakeRepository();
    setUp(repository);
    render(LoginPage);

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('signs in with an email as the identifier', async () => {
    const { repository, login } = makeFakeRepository();
    setUp(repository);
    render(LoginPage);

    await signIn('ada@example.com', 'hunter22');

    await waitFor(() => expect(login).toHaveBeenCalledWith('ada@example.com', 'hunter22'));
  });

  it('shows a button for each identity provider, to its start route with the way back', async () => {
    const { repository } = makeFakeRepository({
      listSignInMethods: vi.fn().mockResolvedValue({
        providers: [{ slug: 'github', displayName: 'GitHub', kind: 'github' }],
        signUpMode: 'closed',
      }),
    });
    setUp(repository);
    history.replaceState(null, '', loginPath('/acme/projects'));
    render(LoginPage);

    const button = await screen.findByRole('link', { name: 'Continue with GitHub' });
    const href = new URL(button.getAttribute('href') ?? '', window.location.origin);
    expect(href.pathname).toBe('/auth/github/start');
    expect(href.searchParams.get('return_to')).toBe(`${window.location.origin}/acme/projects`);
    expect(href.searchParams.has('from')).toBe(false);
    expect(button).toHaveAttribute('rel', 'external');
  });

  it('gives the origin of a sign-up to the provider, and keeps it out of the way back', async () => {
    setUp(
      makeFakeRepository({
        listSignInMethods: vi.fn().mockResolvedValue({
          providers: [{ slug: 'github', displayName: 'GitHub', kind: 'github' }],
          signUpMode: 'open',
        }),
      }).repository,
    );
    history.replaceState(null, '', '/login?from=home-hero#next=%2F');
    render(LoginPage);

    const button = await screen.findByRole('link', { name: 'Continue with GitHub' });
    const { searchParams } = new URL(button.getAttribute('href') ?? '', window.location.origin);
    expect(searchParams.get('from')).toBe('home-hero');
    expect(searchParams.get('return_to')).toBe(`${window.location.origin}/`);
  });

  describe('the notice of the terms under the providers', () => {
    const withGitHub = () =>
      makeFakeRepository({
        listSignInMethods: vi.fn().mockResolvedValue({
          providers: [{ slug: 'github', displayName: 'GitHub', kind: 'github' }],
          signUpMode: 'open',
        }),
      }).repository;

    it('links the terms to accept and the privacy policy, in a new tab', async () => {
      setUp(withGitHub());
      teardown.push(withLegalInfo(termsToAcceptAt('2.0')).restore);
      render(LoginPage);

      const terms = await screen.findByRole('link', { name: 'Terms of service' });
      const notice = terms.closest('p');
      expect(notice).toHaveTextContent(
        'By continuing, you agree to the Terms of service and acknowledge the Privacy policy.',
      );
      expect(terms).toHaveAttribute('href', '/legal/terms');
      expect(terms).toHaveAttribute('target', '_blank');
      expect(screen.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute(
        'href',
        '/legal/privacy',
      );
    });

    it('names the terms alone when the privacy policy is off', async () => {
      setUp(withGitHub());
      const terms = legalDocument('terms', { version: '2.0', acceptanceRequired: true });
      teardown.push(withLegalInfo(legalInfo(terms)).restore);
      render(LoginPage);

      const link = await screen.findByRole('link', { name: 'Terms of service' });
      expect(link.closest('p')).toHaveTextContent(
        'By continuing, you agree to the Terms of service.',
      );
    });

    it('shows no notice when the terms need no acceptance', async () => {
      setUp(withGitHub());
      const { info, restore } = withLegalInfo(
        legalInfo(legalDocument('terms', { version: '2.0' })),
      );
      teardown.push(restore);
      render(LoginPage);

      await screen.findByRole('link', { name: 'Continue with GitHub' });
      await waitFor(() => expect(info).toHaveBeenCalled());
      expect(screen.queryByText(/By continuing/)).not.toBeInTheDocument();
    });
  });

  it('links to the sign-up page only when the sign-up is open', async () => {
    const { repository } = makeFakeRepository({
      listSignInMethods: vi.fn().mockResolvedValue({ providers: [], signUpMode: 'open' }),
    });
    setUp(repository);
    render(LoginPage);

    expect(await screen.findByRole('link', { name: 'No account yet? Create one' })).toHaveAttribute(
      'href',
      '/sign-up',
    );
  });

  it('keeps the origin of a sign-up in its links, and never sends it with a sign-in', async () => {
    const { repository, login } = makeFakeRepository({
      listSignInMethods: vi.fn().mockResolvedValue({ providers: [], signUpMode: 'open' }),
    });
    setUp(repository);
    history.replaceState(null, '', '/login?from=home-hero#next=%2F');
    render(LoginPage);

    expect(await screen.findByRole('link', { name: 'No account yet? Create one' })).toHaveAttribute(
      'href',
      '/sign-up?from=home-hero',
    );
    expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute(
      'href',
      '/forgot-password?from=home-hero',
    );
    await signIn();

    await waitFor(() =>
      expect(testNavigator.navigate).toHaveBeenCalledWith('/', { replace: true }),
    );
    expect(login).toHaveBeenCalledExactlyOnceWith('ravenne', 'hunter2');
  });

  it('ignores a wrong origin, with no message', async () => {
    const { repository } = makeFakeRepository({
      listSignInMethods: vi.fn().mockResolvedValue({ providers: [], signUpMode: 'open' }),
    });
    setUp(repository);
    history.replaceState(null, '', '/login?from=%3Cscript%3Ex');
    render(LoginPage);

    expect(await screen.findByRole('link', { name: 'No account yet? Create one' })).toHaveAttribute(
      'href',
      '/sign-up',
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows no sign-up link on a closed server', async () => {
    const { repository } = makeFakeRepository();
    setUp(repository);
    render(LoginPage);

    await waitFor(() => expect(repository.listSignInMethods).toHaveBeenCalled());
    expect(
      screen.queryByRole('link', { name: 'No account yet? Create one' }),
    ).not.toBeInTheDocument();
  });
});
