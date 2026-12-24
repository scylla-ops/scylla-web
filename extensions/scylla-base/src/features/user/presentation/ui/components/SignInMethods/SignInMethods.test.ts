import { describe, it, expect, vi, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { leaves } from '@test/layout.ts';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import SignInMethods from './SignInMethods.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

let teardown: Array<() => void> = [];

const setUp = (hasPassword: boolean, failure?: Error) => {
  const userRepository = {
    listSignInMethods: vi.fn().mockResolvedValue({
      hasPassword,
      identities: [
        { provider: 'github', subject: '42', email: 'ada@example.com', linkedAt: '2026-01-01' },
      ],
    }),
    unlinkIdentity: vi.fn().mockResolvedValue(undefined),
  };
  const loginRepository = {
    listSignInMethods: vi.fn().mockResolvedValue({
      providers: [
        { slug: 'github', displayName: 'GitHub', kind: 'github' },
        { slug: 'corp', displayName: 'Corp SSO', kind: 'oidc' },
      ],
      signUpMode: 'closed',
    }),
  };
  if (failure) userRepository.listSignInMethods.mockRejectedValueOnce(failure);
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({ user: { userRepository }, login: { loginRepository } }),
  ];
  render(SignInMethods);
  return userRepository;
};

afterEach(() => teardown.forEach(restore => restore()));

describe('SignInMethods', () => {
  it('lists the identities by the name of their provider, and links another one', async () => {
    setUp(true);

    expect(await screen.findByText('GitHub')).toBeInTheDocument();
    const link = await screen.findByRole('link', { name: 'Link Corp SSO' });
    expect(link.getAttribute('href')).toMatch(/^\/auth\/corp\/start\?.*link=true/);
    expect(link).toHaveAttribute('rel', 'external');
    expect(screen.queryByRole('link', { name: 'Link GitHub' })).toBeNull();
  });

  it('unlinks an identity when a password stays', async () => {
    const repository = setUp(true);
    const user = userEvent.setup();

    await screen.findByText('GitHub');
    await user.click(screen.getByRole('button', { name: 'Unlink' }));

    await waitFor(() => expect(repository.unlinkIdentity).toHaveBeenCalledWith('github', '42'));
  });

  it('keeps the last way to sign in', async () => {
    setUp(false);

    await screen.findByText('GitHub');
    expect(screen.getByRole('button', { name: 'Unlink' })).toBeDisabled();
  });

  describe('the methods that do not load', () => {
    it('says nothing about the password, and offers no provider to link', async () => {
      setUp(false, new Error('raw text'));

      const alert = await screen.findByRole('alert');

      expect(alert).toHaveAttribute('data-size', 'compact');
      expect(within(alert).getByText("We couldn't load the ways to sign in")).toBeInTheDocument();
      expect(
        within(alert).getByText('Something went wrong. Try again in a moment.'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('list', { name: 'Ways to sign in' })).not.toBeInTheDocument();
      expect(screen.queryByText('No password: you sign in with a provider.')).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /^Link / })).not.toBeInTheDocument();
    });

    it('gives the reason of a refused call, then shows the methods after "Try again"', async () => {
      const error = new ScyllaError('nope', { code: 'PERMISSION_DENIED' });
      const repository = setUp(true, error);
      const alert = await screen.findByRole('alert');
      expect(within(alert).getByText(error.userMessage())).toBeInTheDocument();
      const retry = within(alert).getByRole('button', { name: 'Try again' });
      let answer!: () => void;
      const held = new Promise<void>(resolve => (answer = resolve));
      const load = repository.listSignInMethods.getMockImplementation()!;
      repository.listSignInMethods.mockImplementationOnce(() => held.then(load));

      await userEvent.click(retry);
      expect(screen.getByRole('alert')).toBe(alert);
      expect(retry).toHaveAttribute('aria-disabled', 'true');
      answer();

      expect(await screen.findByText('GitHub')).toBeInTheDocument();
      expect(leaves(alert)).toBe(true);
    });
  });
});
