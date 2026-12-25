import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { toast } from '@scylla/ui/utils';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';
import {
  legalDocument,
  legalInfo,
  termsToAcceptAt,
  withLegalInfo,
  type LegalAnswer,
} from '../../__test__/legal-info.fixture.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { arrival } from '../ArrivalOverlay/arrival.state.svelte.ts';
import { knownAddress } from '../known-address.state.svelte.ts';
import SignUpPage from './SignUp.page.svelte';

let teardown: Array<() => void> = [];
let signUp: ReturnType<typeof vi.fn>;
let login: ReturnType<typeof vi.fn>;
let client: ReturnType<typeof withQueryClient>['queryClient'];
let navigator: ReturnType<typeof installTestNavigator>;
let resendVerificationEmail: ReturnType<typeof vi.fn>;

/** What `ListSignInMethods` answers. */
let methods: { providers: unknown[]; signUpMode: string; mailSender: string } | Error;

const GITHUB = { slug: 'github', displayName: 'GitHub', kind: 'github' };

let readLegalInfo: ReturnType<typeof withLegalInfo>['info'];

/** Opens the page. `legal`: the legal settings of each read; none by default. */
const openAt = async (url: string, ...legal: LegalAnswer[]) => {
  history.replaceState(null, '', url);
  signUp = vi.fn().mockResolvedValue(undefined);
  login = vi.fn().mockResolvedValue(undefined);
  navigator = installTestNavigator();
  resendVerificationEmail = vi.fn().mockResolvedValue(undefined);
  const listSignInMethods = vi.fn(() =>
    methods instanceof Error ? Promise.reject(methods) : Promise.resolve(methods),
  );
  const cache = withQueryClient();
  client = cache.queryClient;
  const served = withLegalInfo(legal[0] ?? legalInfo(), ...legal.slice(1));
  readLegalInfo = served.info;
  teardown = [
    cache.restore,
    navigator.restore,
    arrival.reset,
    served.restore,
    withRegistry({
      login: { loginRepository: { signUp, login, resendVerificationEmail, listSignInMethods } },
    }),
  ];
  render(SignUpPage);
  await focusSettled();
};

beforeEach(() => {
  methods = { providers: [], signUpMode: 'open', mailSender: 'no-reply@scylla.example' };
});

afterEach(() => {
  knownAddress.forget();
  teardown.forEach(restore => restore());
  history.replaceState(null, '', '/');
});

const type = async () => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Name'), '  Ada Lovelace ');
  await user.type(screen.getByLabelText('Email'), 'ada@example.com');
  await user.type(screen.getByLabelText('Password'), 'correct horse');
  await user.type(screen.getByLabelText('Confirm the password'), 'correct horse');
  return user;
};

const fill = async () => {
  const user = await type();
  await user.click(screen.getByRole('button', { name: 'Create the account' }));
};

const termsBox = () => screen.findByRole('checkbox', { name: 'I accept the Terms of service' });

describe('SignUpPage', () => {
  it('shows no error at load, and shows them when the empty form is sent', async () => {
    await openAt('/sign-up');

    expect(screen.queryByText('Enter a valid email address.')).not.toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Create the account' }));

    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
    expect(signUp).not.toHaveBeenCalled();
  });

  it('sends the trimmed name and the email, then says that a mail was sent', async () => {
    await openAt('/sign-up');

    await fill();

    await waitFor(() =>
      expect(signUp).toHaveBeenCalledWith({
        email: 'ada@example.com',
        password: 'correct horse',
        displayName: 'Ada Lovelace',
        invitationToken: '',
      }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      'We sent a link to ada@example.com. Open it to activate your account.',
    );
    expect(knownAddress.value).toBe('ada@example.com');
  });

  it('names the sender of the mail, and sends the link again', async () => {
    await openAt('/sign-up');
    await fill();

    expect(
      await screen.findByText(
        'The mail comes from no-reply@scylla.example. Not in your inbox? Look in your spam or junk folder.',
      ),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Send the link again' }));

    await waitFor(() =>
      expect(resendVerificationEmail).toHaveBeenCalledWith('ada@example.com'),
    );
    expect(await screen.findByText('We sent a new link to ada@example.com.')).toBeInTheDocument();
  });

  it('signs in after the sign-up of an invitation, then opens its workspace, with no mail to wait for', async () => {
    await openAt('/sign-up#invitation=inv-42');
    knownAddress.remember('old@example.com');

    await fill();

    await waitFor(() => expect(login).toHaveBeenCalledWith('ada@example.com', 'correct horse'));
    await waitFor(() =>
      expect(navigator.navigate).toHaveBeenCalledWith(
        '/accept-invitation#token=inv-42&signed-up=1',
        { replace: true },
      ),
    );
    expect(screen.queryByText(/We sent a link/)).not.toBeInTheDocument();
    expect(knownAddress.value).toBeUndefined();
  });

  it.each([
    ['UNAVAILABLE', 'Your account is ready. Sign in.'],
    // The email had an account: the server kept its password, and the page cannot say it.
    [
      'INVALID_CREDENTIALS',
      'Sign in to join the workspace. If you already had an account, use its password.',
    ],
  ] as const)('asks for a sign-in when its own gives %s', async (code, text) => {
    await openAt('/sign-up#invitation=inv-42');
    login.mockRejectedValue(new ScyllaError('no', { code }));

    await fill();

    expect(await screen.findByRole('status')).toHaveTextContent(text);
    const link = screen.getByRole('link', { name: 'Sign in' });
    expect(new URLSearchParams(link.getAttribute('href')!.split('#')[1]).get('next')).toBe(
      '/accept-invitation#token=inv-42&signed-up=1',
    );
    expect(screen.queryByRole('button', { name: 'Send the link again' })).not.toBeInTheDocument();
    expect(knownAddress.value).toBe('ada@example.com');
  });

  it('removes the message of a refusal at the next try', async () => {
    await openAt('/sign-up');
    signUp.mockRejectedValueOnce(new ScyllaError('down', { code: 'UNAVAILABLE' }));
    await fill();
    const submit = screen.getByRole('button', { name: 'Create the account' });
    await waitFor(() => expect(submit).not.toHaveAttribute('aria-disabled'));
    expect(knownAddress.value).toBeUndefined();
    // What the global handler of the shell does with the refusal.
    toast.error('The server is not available');

    await userEvent.click(submit);

    expect(await screen.findByRole('status')).toHaveTextContent('We sent a link');
    expect(toast.getActiveToasts()).toEqual([]);
  });

  it('does not sign in after a sign-up with no invitation', async () => {
    await openAt('/sign-up');

    await fill();

    await screen.findByRole('status');
    expect(login).not.toHaveBeenCalled();
  });

  it.each(['/sign-up', '/sign-up#invitation=inv-42'])(
    'keeps no password after the call, at %s',
    async url => {
      await openAt(url);

      await fill();

      await waitFor(() => expect(signUp).toHaveBeenCalled());
      await waitFor(() => expect(client.getMutationCache().getAll()).toEqual([]));
    },
  );

  it('sends the invitation of the link, and takes it out of the address bar', async () => {
    await openAt('/sign-up#invitation=inv-42');
    expect(window.location.hash).toBe('');

    await fill();

    await waitFor(() =>
      expect(signUp).toHaveBeenCalledWith(expect.objectContaining({ invitationToken: 'inv-42' })),
    );
  });

  it.each(['/sign-up?from=home-hero', '/sign-up?from=home-hero#invitation=inv-42'])(
    'sends the origin of %s, and keeps it in the address and in the link to the sign-in page',
    async url => {
      await openAt(url);

      expect(window.location.search).toBe('?from=home-hero');
      expect(screen.getByRole('link', { name: /Already have an account/ })).toHaveAttribute(
        'href',
        '/login?from=home-hero',
      );
      await fill();

      await waitFor(() =>
        expect(signUp).toHaveBeenCalledWith(expect.objectContaining({ signUpSource: 'home-hero' })),
      );
    },
  );

  it.each(['', '?from=%3Cscript%3Ex', '?from=Home', '?from=', '?from=a&from=b'])(
    'signs up with no origin and no message at /sign-up%s',
    async search => {
      await openAt(`/sign-up${search}`);

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Already have an account/ })).toHaveAttribute(
        'href',
        '/login',
      );
      await fill();

      expect(await screen.findByRole('status')).toHaveTextContent('We sent a link');
      expect(signUp.mock.calls[0][0]).not.toHaveProperty('signUpSource');
    },
  );

  it('keeps the origin in the link of an account that must sign in', async () => {
    await openAt('/sign-up?from=home-hero#invitation=inv-42');
    login.mockRejectedValue(new ScyllaError('no', { code: 'UNAVAILABLE' }));

    await fill();

    await screen.findByRole('status');
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toMatch(
      /^\/login\?from=home-hero#next=/,
    );
  });

  describe('the identity providers', () => {
    const withMode = (signUpMode: string, providers: unknown[] = [GITHUB]) => {
      methods = { providers, signUpMode, mailSender: '' };
    };
    const button = () => screen.findByRole('link', { name: 'Continue with GitHub' });
    const startOf = (link: HTMLElement) =>
      new URL(link.getAttribute('href') ?? '', window.location.origin);
    /** The answer of the server is on the page. */
    const methodsRead = () => waitFor(() => expect(client.isFetching()).toBe(0));

    it.each([
      ['open', '/sign-up'],
      ['open', '/sign-up#invitation=inv-42'],
      ['invite_only', '/sign-up#invitation=inv-42'],
    ])('are there in the mode %s at %s', async (mode, url) => {
      withMode(mode);
      await openAt(url);

      expect(await button()).toHaveAttribute('rel', 'external');
      expect(screen.getByText('or')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Create the account' })).toBeInTheDocument();
    });

    it.each([
      ['invite_only', '/sign-up'],
      ['closed', '/sign-up'],
      ['closed', '/sign-up#invitation=inv-42'],
    ])('are not there in the mode %s at %s', async (mode, url) => {
      withMode(mode);
      await openAt(url);
      await methodsRead();

      expect(screen.queryByRole('link', { name: /Continue with/ })).not.toBeInTheDocument();
      expect(screen.queryByText('or')).not.toBeInTheDocument();
    });

    it('show no separator when the server has none', async () => {
      withMode('open', []);
      await openAt('/sign-up');
      await methodsRead();

      expect(screen.queryByText('or')).not.toBeInTheDocument();
    });

    it('are not there when the server does not tell them, and the form still works', async () => {
      methods = new ScyllaError('down', { code: 'INTERNAL' });
      await openAt('/sign-up');
      await methodsRead();

      expect(screen.queryByRole('link', { name: /Continue with/ })).not.toBeInTheDocument();
      await fill();
      expect(await screen.findByRole('status')).toHaveTextContent('We sent a link');
    });

    it('go away with the form when a mail waits', async () => {
      withMode('open');
      await openAt('/sign-up');
      await button();

      await fill();

      await screen.findByRole('status');
      expect(screen.queryByRole('link', { name: /Continue with/ })).not.toBeInTheDocument();
    });

    it('start with the origin, and come back to the app', async () => {
      withMode('open');
      await openAt('/sign-up?from=home-hero');

      const start = startOf(await button());
      expect(start.pathname).toBe('/auth/github/start');
      expect(start.searchParams.get('from')).toBe('home-hero');
      expect(start.searchParams.get('return_to')).toBe(`${window.location.origin}/`);
    });

    // In `open`, the page of the invitation accepts it: a refusal must show there.
    it.each([
      ['open', '/accept-invitation#token=inv-42'],
      ['invite_only', '/accept-invitation#token=inv-42&signed-up=1'],
    ])('come back to the invitation in the mode %s, at %s', async (mode, path) => {
      withMode(mode);
      await openAt('/sign-up#invitation=inv-42');

      const start = startOf(await button());
      expect(start.searchParams.has('from')).toBe(false);
      expect(start.searchParams.get('return_to')).toBe(window.location.origin + path);
    });

    it.each([
      [
        'and the privacy policy',
        termsToAcceptAt('2.0'),
        'By continuing, you agree to the Terms of service and acknowledge the Privacy policy.',
      ],
      [
        'alone',
        legalInfo(legalDocument('terms', { version: '2.0', acceptanceRequired: true })),
        'By continuing, you agree to the Terms of service.',
      ],
    ])('have the notice of the terms %s', async (_case, legal, text) => {
      withMode('open');
      await openAt('/sign-up', legal);

      expect(await screen.findByText(/By continuing, you agree/)).toHaveTextContent(text);
    });

    it('keep the origin out of the storage of the browser, and make the dots of the mark wait', async () => {
      withMode('open');
      await openAt('/sign-up?from=home-hero');
      const stayHere = (event: Event) => event.preventDefault();
      window.addEventListener('click', stayHere);
      teardown.push(() => {
        window.removeEventListener('click', stayHere);
        sessionStorage.clear();
      });

      await userEvent.click(await button());

      expect(sessionStorage.getItem('scylla.sign-in-arrival')).toContain('"to":"/"');
      expect(JSON.stringify([{ ...sessionStorage }, { ...localStorage }, document.cookie])).not.toContain(
        'home-hero',
      );
      await waitFor(() =>
        expect(document.querySelector('[data-slot="logo-mark"]')).toHaveAttribute(
          'data-state',
          'waiting',
        ),
      );
    });
  });

  describe('when the terms need an acceptance', () => {
    it('asks for the tick of the box at the submit, then sends the version', async () => {
      await openAt('/sign-up', termsToAcceptAt('2.0'));
      const box = await termsBox();
      const user = await type();
      const submit = screen.getByRole('button', { name: 'Create the account' });

      expect(box).not.toBeChecked();
      await user.click(submit);
      expect(box).toHaveAccessibleDescription('Accept the terms to continue.');
      await waitFor(() => expect(box).toHaveFocus());
      expect(signUp).not.toHaveBeenCalled();

      await user.click(box);
      expect(box).not.toHaveAttribute('aria-invalid');
      await user.click(submit);

      await waitFor(() =>
        expect(signUp).toHaveBeenCalledWith(
          expect.objectContaining({ acceptedTermsVersion: '2.0' }),
        ),
      );
      expect(await screen.findByRole('status')).toHaveTextContent('We sent a link to ada@example.com');
    });

    it('links the terms and the privacy policy in a new tab', async () => {
      await openAt('/sign-up', termsToAcceptAt('2.0'));
      await termsBox();

      const terms = screen.getByRole('link', { name: 'Terms of service' });
      const privacy = screen.getByRole('link', { name: 'Privacy policy' });
      expect(terms).toHaveAttribute('href', '/legal/terms');
      expect(terms).toHaveAttribute('target', '_blank');
      expect(privacy).toHaveAttribute('href', '/legal/privacy');
      expect(privacy.closest('p')).toHaveTextContent(
        'We use your data to create and run your account. See the Privacy policy.',
      );
    });

    it('unticks the box and names the new version when the terms changed', async () => {
      await openAt('/sign-up', termsToAcceptAt('2.0'), termsToAcceptAt('3.0'));
      const box = await termsBox();
      const user = await type();
      signUp.mockRejectedValueOnce(
        new ScyllaError('refused', {
          code: 'FAILED_PRECONDITION',
          reason: 'TERMS_NOT_ACCEPTED',
          metadata: { version: '3.0' },
        }),
      );

      await user.click(box);
      await user.click(screen.getByRole('button', { name: 'Create the account' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'The terms changed while you filled in the form (version 3.0). Read them and tick the box again.',
      );
      expect(await termsBox()).not.toBeChecked();
      await user.click(screen.getByRole('button', { name: 'Create the account' }));
      // The refusal stays: it says why the box lost its tick.
      expect(screen.getByRole('alert')).toHaveTextContent('The terms changed');
      expect(signUp).toHaveBeenCalledOnce();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      await waitFor(() => expect(readLegalInfo).toHaveBeenCalledTimes(2));

      await user.click(await termsBox());
      // The line folds out over a short motion: the box no longer points to it at once.
      expect(await termsBox()).not.toHaveAttribute('aria-describedby');
      await user.click(screen.getByRole('button', { name: 'Create the account' }));
      await waitFor(() =>
        expect(signUp).toHaveBeenLastCalledWith(
          expect.objectContaining({ acceptedTermsVersion: '3.0' }),
        ),
      );
    });
  });

  it('says that the terms did not load, sends nothing, and shows the box after a new try', async () => {
    const boom = Promise.reject(new ScyllaError('boom', { code: 'INTERNAL' }));
    await openAt('/sign-up', boom, termsToAcceptAt('2.0'));

    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load the terms");
    await fill();
    expect(signUp).not.toHaveBeenCalled();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));

    expect(await termsBox()).not.toBeChecked();
    expect(screen.queryByText("We couldn't load the terms")).not.toBeInTheDocument();
  });

  it('shows no box and sends no version when the terms need no acceptance', async () => {
    await openAt('/sign-up', legalInfo(legalDocument('terms', { version: '2.0' })));
    await waitFor(() => expect(readLegalInfo).toHaveBeenCalled());

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByText(/We use your data/)).not.toBeInTheDocument();
    await fill();

    await waitFor(() => expect(signUp).toHaveBeenCalled());
    expect(signUp.mock.calls[0][0]).not.toHaveProperty('acceptedTermsVersion');
  });
});
