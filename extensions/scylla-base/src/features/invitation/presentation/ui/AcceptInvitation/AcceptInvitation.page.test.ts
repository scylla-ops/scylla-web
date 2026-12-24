import { describe, it, expect, vi, afterEach } from 'vitest';
import type * as Login from '@base/features/login';
import { screen, waitFor } from '@testing-library/svelte';
import { contextStore } from '@platform/context';
import { installTestNavigator } from '@test/navigator.ts';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import AcceptInvitationPage from './AcceptInvitation.page.svelte';

const hasSession = vi.hoisted(() => vi.fn<() => Promise<boolean>>());
vi.mock('@base/features/login', async original => ({
  ...(await original<typeof Login>()),
  hasSession,
}));

let teardown: Array<() => void> = [];
let accept: ReturnType<typeof vi.fn>;
let navigator: ReturnType<typeof installTestNavigator>;

const openAt = (
  url: string,
  {
    signedIn = true,
    refusal,
    outage,
    workspaces = [{ id: 'ws-2', name: 'Globex', slug: 'globex' }],
  }: { signedIn?: boolean; refusal?: ScyllaError; outage?: ScyllaError; workspaces?: unknown[] } = {},
) => {
  history.replaceState(null, '', url);
  if (outage) hasSession.mockRejectedValue(outage);
  else hasSession.mockResolvedValue(signedIn);
  accept = refusal ? vi.fn().mockRejectedValue(refusal) : vi.fn().mockResolvedValue('ws-2');
  const getMine = vi.fn().mockResolvedValue(workspaces);
  const cache = withQueryClient();
  navigator = installTestNavigator();
  teardown = [
    cache.restore,
    navigator.restore,
    withRegistry({
      invitation: { invitationRepository: { accept } },
      workspace: { workspaceRepository: { getMine } },
    }),
  ];
  render(AcceptInvitationPage);
};

afterEach(() => {
  teardown.forEach(restore => restore());
  history.replaceState(null, '', '/');
  localStorage.clear();
});

describe('AcceptInvitationPage', () => {
  it('accepts the link of a signed-in user, then opens the workspace', async () => {
    openAt('/accept-invitation#token=tok-1');

    await waitFor(() => expect(accept).toHaveBeenCalledWith('tok-1'));
    await waitFor(() =>
      expect(navigator.navigate).toHaveBeenCalledWith('/globex/dashboard', { replace: true }),
    );
    expect(contextStore.getState().workspace).toEqual({
      id: 'ws-2',
      name: 'Globex',
      slug: 'globex',
    });
  });

  it('does not accept the link while the server does not answer', async () => {
    openAt('/accept-invitation#token=tok-1', {
      outage: new ScyllaError('down', { code: 'UNAVAILABLE' }),
    });

    expect(await screen.findByRole('link', { name: /sign in/i })).toBeInTheDocument();
    expect(accept).not.toHaveBeenCalled();
  });

  it('asks a signed-out person to sign in or to create an account, with the invitation', async () => {
    openAt('/accept-invitation#token=tok-1', { signedIn: false });

    expect(await screen.findByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/sign-up#invitation=tok-1',
    );
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toMatch(
      /^\/login#next=/,
    );
    expect(accept).not.toHaveBeenCalled();
  });

  it('keeps the origin of the person in its two links', async () => {
    openAt('/accept-invitation?from=home-hero#token=tok-1', { signedIn: false });

    expect(await screen.findByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/sign-up?from=home-hero#invitation=tok-1',
    );
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toMatch(
      /^\/login\?from=home-hero#next=/,
    );
  });

  it('opens the workspace that a new account joined with its sign-up', async () => {
    localStorage.setItem('userId', 'me');
    openAt('/accept-invitation#token=used&signed-up=1', {
      refusal: new ScyllaError('not open', { code: 'INVALID_ARGUMENT' }),
      workspaces: [
        { id: 'ws-1', name: 'Personal', slug: 'ada', owner: { id: 'me', username: 'ada' } },
        { id: 'ws-2', name: 'Globex', slug: 'globex', owner: { id: 'bob', username: 'bob' } },
      ],
    });

    await waitFor(() =>
      expect(navigator.navigate).toHaveBeenCalledWith('/globex/dashboard', { replace: true }),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    ['no workspace', []],
    ['more than one workspace', ['ws-2', 'ws-3']],
  ])('says that the link is not valid after a sign-up when %s can be the one', async (_, ids) => {
    localStorage.setItem('userId', 'me');
    openAt('/accept-invitation#token=used&signed-up=1', {
      refusal: new ScyllaError('not open', { code: 'INVALID_ARGUMENT' }),
      workspaces: ids.map(id => ({
        id,
        name: id,
        slug: id,
        owner: { id: 'bob', username: 'bob' },
      })),
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This invitation is no longer valid',
    );
    expect(navigator.navigate).not.toHaveBeenCalled();
  });

  it('says that a refused link is not valid, and keeps the origin', async () => {
    openAt('/accept-invitation?from=home-hero#token=used', {
      refusal: new ScyllaError('the invitation is used', { code: 'FAILED_PRECONDITION' }),
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This invitation is no longer valid',
    );
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/login?from=home-hero',
    );
  });
});
