import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { render, withRegistry, withQueryClient } from '@test/render.ts';
import { expectNoLayoutShift, leaves } from '@test/layout.ts';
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

  describe('after a refused sign-in', () => {
    const invalid = () => new ScyllaError('bad credentials', { code: 'INVALID_CREDENTIALS' });
    // The page does not depend on the code of the refusal.
    const notVerified = () =>
      new ScyllaError('verify your email first', {
        code: 'FAILED_PRECONDITION',
        reason: 'EMAIL_NOT_VERIFIED',
      });

    const open = (overrides: Partial<LoginRepository> = {}) => {
      const { repository } = makeFakeRepository({
        login: vi.fn().mockRejectedValue(invalid()),
        listSignInMethods: vi.fn().mockResolvedValue({
          providers: [{ slug: 'github', displayName: 'GitHub', kind: 'github' }],
          signUpMode: 'open',
          mailSender: 'no-reply@scylla.example',
        }),
        ...overrides,
      });
      setUp(repository);
      return { repository, ...render(LoginPage) };
    };
    const newLink = () => screen.getByRole('button', { name: 'Send me a new link' });
    const result = () => screen.getByRole('status');
    const retry = async (identifier?: string) => {
      const field = screen.getByLabelText('Email or username');
      if (identifier) {
        await userEvent.clear(field);
        await userEvent.type(field, identifier);
      }
      await userEvent.click(signInButton());
      await waitFor(() => expect(signInButton()).not.toHaveAttribute('aria-disabled'));
    };

    beforeEach(() => {
      // A part that goes leaves the page at once: jsdom never ends an `out:` transition.
      window.matchMedia = vi.fn().mockReturnValue({ matches: true });
    });

    it('says what to do next, in one alert and with no toast', async () => {
      open();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();

      await signIn('ada@example.com', 'wrong');

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('Incorrect email or password.');
      expect(alert).toHaveTextContent('New account? Open the link in our mail first.');
      expect(alert).not.toContainElement(newLink());
      expect(result()).toHaveTextContent(/^$/);
      expect(toast.getActiveToasts()).toEqual([]);
      expect(testNavigator.navigate).not.toHaveBeenCalled();
      expect(arrival.phase).toBe('idle');
    });

    it('shows the same page for each refusal code', async () => {
      const pages: string[] = [];
      for (const refusal of [invalid(), notVerified()]) {
        const { container, unmount } = open({ login: vi.fn().mockRejectedValue(refusal) });
        await screen.findByRole('link', { name: 'Continue with GitHub' });
        await signIn('ada@example.com', 'hunter22');
        await screen.findByRole('alert');
        await waitFor(() => expect(signInButton()).not.toHaveAttribute('aria-disabled'));
        await userEvent.click(newLink());
        await waitFor(() => expect(result()).toHaveTextContent('If ada@example.com belongs'));
        await waitFor(() => expect(newLink()).not.toHaveAttribute('aria-disabled'));
        // The ids of the labels come from a counter of the app.
        pages.push(container.innerHTML.replace(/bits-c\d+/g, 'bits'));
        unmount();
        teardown.forEach(restore => restore());
      }

      expect(pages[1]).toBe(pages[0]);
    });

    it('moves nothing above the part when it opens', async () => {
      const { container } = open();
      await screen.findByRole('link', { name: 'Continue with GitHub' });
      await userEvent.type(screen.getByLabelText('Email or username'), 'ada@example.com');
      await userEvent.type(screen.getByLabelText('Password'), 'wrong');

      await expectNoLayoutShift(
        async () => {
          await userEvent.click(signInButton());
          await screen.findByRole('alert');
          await waitFor(() => expect(signInButton()).not.toHaveAttribute('aria-disabled'));
        },
        [signInButton(), screen.getByLabelText('Password')],
        { within: container.querySelector('form')! },
      );
    });

    it('keeps the top of the column from the submit, before the part opens', async () => {
      let refuse: () => void = () => undefined;
      const login = vi.fn(
        () => new Promise<void>((_, reject) => (refuse = () => reject(invalid()))),
      );
      open({ login });
      // jsdom has no layout: the logo is 180 px under the top of its column.
      const [logo] = screen.getAllByAltText('Scylla');
      const column = logo.parentElement!;
      logo.getBoundingClientRect = () => new DOMRect(0, 200, 100, 40);
      column.getBoundingClientRect = () => new DOMRect(0, 20, 100, 700);
      expect(column.style.paddingTop).toBe('');

      await signIn('ada@example.com', 'wrong');

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(column.style.paddingTop).toBe('180px');
      refuse();
      await screen.findByRole('alert');
      expect(column.style.paddingTop).toBe('180px');
      expect(column.style.justifyContent).toBe('flex-start');
    });

    it('sends the link to the email of the sign-in, and does not tell whether an account uses it', async () => {
      const { repository } = open();
      await signIn(' ada@example.com', 'wrong');
      await screen.findByRole('alert');

      await expectNoLayoutShift(async () => {
        await userEvent.click(newLink());
        await waitFor(() => expect(result()).toHaveTextContent(/new link/));
        await waitFor(() => expect(newLink()).not.toHaveAttribute('aria-disabled'));
      }, [signInButton(), newLink()]);

      expect(repository.resendVerificationEmail).toHaveBeenCalledExactlyOnceWith('ada@example.com');
      expect(result()).toHaveTextContent(
        "If ada@example.com belongs to an account that isn't active yet, we sent it a new link.",
      );
      expect(result()).toHaveTextContent('The mail comes from no-reply@scylla.example.');
      expect(newLink()).toHaveFocus();
    });

    it('keeps the last result while the next request runs, then shows a new one', async () => {
      let answer: () => void = () => undefined;
      const resendVerificationEmail = vi
        .fn()
        .mockResolvedValueOnce(undefined)
        .mockReturnValue(new Promise<void>(resolve => (answer = () => resolve())));
      open({ resendVerificationEmail });
      await signIn('ada@example.com', 'wrong');
      await screen.findByRole('alert');
      await userEvent.click(newLink());
      const first = await screen.findByText(/^If ada@example.com/);

      await userEvent.click(newLink());

      await waitFor(() => expect(newLink()).toHaveAttribute('aria-busy', 'true'));
      expect(first).toBeInTheDocument();
      answer();
      await waitFor(() => expect(first).not.toBeInTheDocument());
      expect(result()).toHaveTextContent('If ada@example.com belongs');
    });

    it('says when there are too many requests', async () => {
      const limited = new ScyllaError('slow down', { code: 'RESOURCE_EXHAUSTED' });
      open({ resendVerificationEmail: vi.fn().mockRejectedValue(limited) });
      await signIn('ada@example.com', 'wrong');
      await screen.findByRole('alert');

      await userEvent.click(newLink());

      await waitFor(() =>
        expect(result()).toHaveTextContent('Too many attempts. Try again in a few minutes.'),
      );
    });

    it('removes the last result when a request fails', async () => {
      const resendVerificationEmail = vi
        .fn()
        .mockResolvedValueOnce(undefined)
        .mockRejectedValue(new ScyllaError('down', { code: 'UNAVAILABLE' }));
      open({ resendVerificationEmail });
      await signIn('ada@example.com', 'wrong');
      await screen.findByRole('alert');
      await userEvent.click(newLink());
      await waitFor(() => expect(result()).toHaveTextContent('If ada@example.com belongs'));

      await userEvent.click(newLink());

      await waitFor(() => expect(result()).toHaveTextContent(/^$/));
      await waitFor(() => expect(newLink()).not.toHaveAttribute('aria-disabled'));
    });

    it('stays open during the next try, and announces a second refusal', async () => {
      const login = vi.fn().mockRejectedValueOnce(invalid());
      let refuse: () => void = () => undefined;
      login.mockReturnValue(new Promise<void>((_, reject) => (refuse = () => reject(invalid()))));
      open({ login });
      await signIn('ada@example.com', 'wrong');
      const alert = await screen.findByRole('alert');
      const texts = alert.firstElementChild;

      await userEvent.click(signInButton());

      await waitFor(() => expect(signInButton()).toHaveAttribute('aria-disabled', 'true'));
      expect(alert.firstElementChild).toBe(texts);
      refuse();
      await waitFor(() => expect(alert.firstElementChild).not.toBe(texts));
      expect(screen.getByRole('alert')).toBe(alert);
      expect(alert.childElementCount).toBe(1);
    });

    it('keeps the result for the same identifier, and removes it for another one', async () => {
      open();
      await signIn('ada@example.com', 'wrong');
      await screen.findByRole('alert');
      await userEvent.click(newLink());
      await waitFor(() => expect(result()).toHaveTextContent('If ada@example.com belongs'));

      await retry();
      expect(result()).toHaveTextContent('If ada@example.com belongs');

      await retry('bob@example.com');
      await waitFor(() => expect(result()).toHaveTextContent(/^$/));

      await retry('ada@example.com');
      expect(result()).toHaveTextContent(/^$/);
    });

    it('closes after an error that is not a refusal', async () => {
      const login = vi
        .fn()
        .mockRejectedValueOnce(invalid())
        .mockRejectedValue(new ScyllaError('down', { code: 'UNAVAILABLE' }));
      open({ login });
      await signIn('ada@example.com', 'wrong');
      await screen.findByRole('alert');

      await userEvent.click(signInButton());

      await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
      expect(screen.queryByRole('button', { name: 'Send me a new link' })).not.toBeInTheDocument();
    });

    it('sends nothing from the button of a part that closes', async () => {
      const login = vi
        .fn()
        .mockRejectedValueOnce(invalid())
        .mockRejectedValue(new ScyllaError('down', { code: 'UNAVAILABLE' }));
      const { repository } = open({ login });
      const failed = vi.fn((event: ErrorEvent) => event.preventDefault());
      window.addEventListener('error', failed);
      teardown.push(() => window.removeEventListener('error', failed));
      await signIn('ada@example.com', 'wrong');
      await screen.findByRole('alert');
      const button = newLink();
      // With motion on, the part stays in the page while it closes.
      window.matchMedia = vi.fn().mockReturnValue({ matches: false });
      await userEvent.click(signInButton());
      await waitFor(() => expect(leaves(button)).toBe(true));

      button.click();

      expect(button).toBeInTheDocument();
      expect(failed).not.toHaveBeenCalled();
      expect(repository.resendVerificationEmail).not.toHaveBeenCalled();
    });

    it('stays under the arrival after a success', async () => {
      open({ login: vi.fn().mockRejectedValueOnce(invalid()).mockResolvedValue(undefined) });
      await signIn('ada@example.com', 'wrong');
      const alert = await screen.findByRole('alert');

      await userEvent.click(signInButton());

      await waitFor(() => expect(arrival.phase).not.toBe('idle'));
      expect(alert).toBeInTheDocument();
    });

    it('asks for the email after a username, and gives the focus to its field in the click', async () => {
      const { repository } = open();
      await signIn('ravenne', 'wrong');
      await screen.findByRole('alert');

      // Not `userEvent`: a phone opens its keyboard only for a focus inside the click.
      newLink().click();

      const email = screen.getByLabelText('Email');
      expect(email).toHaveFocus();
      expect(repository.resendVerificationEmail).not.toHaveBeenCalled();
      await userEvent.type(email, 'ada{Enter}');
      await waitFor(() =>
        expect(email).toHaveAccessibleDescription('Enter a valid email address.'),
      );
      expect(email).toHaveFocus();
      expect(repository.resendVerificationEmail).not.toHaveBeenCalled();
      await userEvent.type(email, '@example.com{Enter}');
      expect(newLink()).toHaveFocus();
      await waitFor(() =>
        expect(repository.resendVerificationEmail).toHaveBeenCalledExactlyOnceWith(
          'ada@example.com',
        ),
      );
      await waitFor(() => expect(result()).toHaveTextContent('If ada@example.com belongs'));

      await retry('bob@example.com');
      await waitFor(() => expect(screen.queryByLabelText('Email')).not.toBeInTheDocument());
      expect(newLink()).toBeInTheDocument();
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

  it('puts the form in the one main landmark of the page, with no frame around it', () => {
    const { repository } = makeFakeRepository();
    setUp(repository);
    render(LoginPage);

    expect(screen.getByRole('main')).toContainElement(
      screen.getByRole('heading', { name: 'Sign in' }),
    );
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
