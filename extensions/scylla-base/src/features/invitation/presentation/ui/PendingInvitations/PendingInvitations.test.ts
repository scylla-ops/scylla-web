import { describe, it, expect, vi, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import PendingInvitations from './PendingInvitations.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

let teardown: Array<() => void> = [];

const invitation = {
  id: 'inv-1',
  workspaceId: 'ws-1',
  email: 'ada@example.com',
  role: 'member',
  invitedBy: 'user-1',
  expiresAt: '2030-01-01T00:00:00.000Z',
  sentAt: '2029-12-25T00:00:00.000Z',
};

const inviter = {
  actorId: 'user-1',
  actorKind: 'user',
  displayName: 'Grace Hopper',
  handle: 'grace',
  runner: false,
  roles: [],
  avatarColor: 'chart-2',
};

const setUp = (
  canManage = true,
  {
    list = vi.fn().mockResolvedValue([invitation]),
    onInvite,
  }: { list?: ReturnType<typeof vi.fn>; onInvite?: () => void } = {},
) => {
  const repository = {
    list,
    resend: vi.fn().mockResolvedValue(invitation),
    revoke: vi.fn().mockResolvedValue(undefined),
  };
  permissionsStore.setState({
    permissions: {
      scopes: [
        {
          scope: PermissionScope.WORKSPACE,
          scopeId: 'ws-1',
          access: {
            kind: 'restricted',
            permissions: canManage ? [Permission.ADD_WORKSPACE_MEMBER] : [],
          },
        },
      ],
    },
  });
  const cache = withQueryClient();
  const access = { listMembers: vi.fn().mockResolvedValue([inviter]) };
  teardown = [
    cache.restore,
    withRegistry({
      invitation: { invitationRepository: repository },
      access: { accessRepository: access },
    }),
    () => permissionsStore.setState({ permissions: null }),
  ];
  render(PendingInvitations, { workspaceId: 'ws-1', onInvite });
  return repository;
};

afterEach(() => teardown.forEach(restore => restore()));

describe('PendingInvitations', () => {
  it('lists the open invitations with their role', async () => {
    setUp();

    expect(await screen.findByText('ada@example.com')).toBeInTheDocument();
    expect(screen.getByText(/Member/)).toBeInTheDocument();
  });

  it('shows who sent each invitation, with the avatar of the list of the members', async () => {
    setUp();

    expect(await screen.findByText(/Invited by Grace Hopper/)).toBeInTheDocument();
    const avatar = document.querySelector(
      '[data-part="inviter"] [title="Invited by Grace Hopper"]',
    );
    expect(avatar).toBeInTheDocument();
    expect(avatar).toHaveTextContent('GH');
  });

  it('sends one again and revokes one', async () => {
    const repository = setUp();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Send again ada@example.com' }));
    await waitFor(() => expect(repository.resend).toHaveBeenCalledWith('ws-1', 'inv-1'));

    await user.click(screen.getByRole('button', { name: 'Revoke ada@example.com' }));
    await waitFor(() => expect(repository.revoke).toHaveBeenCalledWith('ws-1', 'inv-1'));
  });

  it('offers to invite by email in the empty card, with the action of the page', async () => {
    const onInvite = vi.fn();
    setUp(true, { list: vi.fn().mockResolvedValue([]), onInvite });

    const heading = await screen.findByRole('heading', { name: 'No open invitation' });
    const state = within(heading.closest<HTMLElement>('[data-slot="empty-state"]')!);
    expect(
      state.getByText('Invitations that wait for an answer show up here.'),
    ).toBeInTheDocument();
    await userEvent.click(state.getByRole('button', { name: 'Invite by email' }));
    expect(onInvite).toHaveBeenCalledOnce();
  });

  it('shows no button in the empty card without an action of the page', async () => {
    setUp(true, { list: vi.fn().mockResolvedValue([]) });

    const heading = await screen.findByRole('heading', { name: 'No open invitation' });
    const state = heading.closest<HTMLElement>('[data-slot="empty-state"]')!;
    expect(within(state).queryByRole('button')).toBeNull();
  });

  it('shows the error state, not the empty card, when the invitations cannot be read', async () => {
    const list = vi
      .fn()
      .mockRejectedValueOnce(new ScyllaError('down', { code: 'INTERNAL' }))
      .mockResolvedValue([invitation]);
    setUp(true, { list });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('data-size', 'compact');
    expect(screen.queryByText('No open invitation')).not.toBeInTheDocument();

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('ada@example.com')).toBeInTheDocument();
  });

  it('keeps the same error state, with a busy button and no skeleton, while "Try again" runs', async () => {
    let answer!: (value: (typeof invitation)[]) => void;
    const list = vi
      .fn()
      .mockRejectedValueOnce(new ScyllaError('down', { code: 'INTERNAL' }))
      .mockReturnValueOnce(new Promise(resolve => (answer = resolve)));
    setUp(true, { list });
    const alert = await screen.findByRole('alert');
    // The skeleton of the first load is still leaving: the stub of `animate` does not end.
    const leaving = screen.queryAllByRole('status');

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('alert')).toBe(alert);
    expect(within(alert).getByRole('button', { name: 'Try again' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.queryAllByRole('status')).toEqual(leaving);
    answer([invitation]);
    expect(await screen.findByText('ada@example.com')).toBeInTheDocument();
  });

  it('shows and reads nothing without the right to manage the workspace', () => {
    const repository = setUp(false);

    expect(screen.queryByText('Open invitations')).not.toBeInTheDocument();
    expect(repository.list).not.toHaveBeenCalled();
  });
});
