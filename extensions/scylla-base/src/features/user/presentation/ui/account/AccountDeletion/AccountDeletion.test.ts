import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type * as Login from '@base/features/login';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import AccountDeletion from './AccountDeletion.svelte';

const signOut = vi.fn();
vi.mock('@base/features/login', async importOriginal => ({
  ...(await importOriginal<typeof Login>()),
  leaveSession: () => signOut(),
}));

let teardown: Array<() => void> = [];
let deleteAccount: ReturnType<typeof vi.fn>;
let listSignInMethods: ReturnType<typeof vi.fn>;

const open = (onOpenChange = vi.fn()) => {
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({ user: { userRepository: { deleteAccount, listSignInMethods } } }),
  ];
  return render(AccountDeletion, { open: true, onOpenChange });
};

const confirmWith = async (password: string) => {
  const user = userEvent.setup();
  const dialog = await screen.findByRole('dialog');
  await focusSettled();
  await user.type(await within(dialog).findByLabelText('Password'), password);
  await user.click(within(dialog).getByRole('button', { name: 'Delete my account' }));
  return dialog;
};

beforeEach(() => {
  vi.clearAllMocks();
  deleteAccount = vi.fn().mockResolvedValue(undefined);
  listSignInMethods = vi.fn().mockResolvedValue({ identities: [], hasPassword: true });
});

afterEach(() => {
  teardown.forEach(restore => restore());
});

describe('AccountDeletion', () => {
  it('deletes the account of the session with the password, then signs out', async () => {
    open();

    await confirmWith('my-password');

    await waitFor(() => expect(deleteAccount).toHaveBeenCalledWith('my-password'));
    await waitFor(() => expect(signOut).toHaveBeenCalledOnce());
  });

  it('shows the refusal of the server, stays signed in, and forgets it at the close', async () => {
    deleteAccount.mockRejectedValue(
      new ScyllaError('Appoint another owner of Acme Corp first', {
        code: 'FAILED_PRECONDITION',
      }),
    );
    const onOpenChange = vi.fn();
    const { rerender } = open(onOpenChange);

    const dialog = await confirmWith('my-password');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Appoint another owner of Acme Corp first',
    );
    expect(signOut).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    await rerender({ open: false });
    await rerender({ open: true });

    await screen.findByRole('dialog');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('asks for no password while the ways to sign in did not load, then follows the account', async () => {
    listSignInMethods.mockRejectedValueOnce(new Error('raw text'));
    listSignInMethods.mockResolvedValue({ identities: [], hasPassword: false });
    open();
    const dialog = await screen.findByRole('dialog');

    const alert = await within(dialog).findByRole('alert');
    expect(within(dialog).queryByLabelText('Password')).not.toBeInTheDocument();
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Delete my account' }));

    expect(within(dialog).queryByLabelText('Password')).not.toBeInTheDocument();
    await waitFor(() => expect(deleteAccount).toHaveBeenCalledWith(''));
  });

  it('gives the focus of "Try again" to the password when the form takes its place', async () => {
    listSignInMethods.mockRejectedValueOnce(new Error('raw text'));
    open();
    const dialog = await screen.findByRole('dialog');
    const retry = await within(dialog).findByRole('button', { name: 'Try again' });
    await focusSettled();

    retry.focus();
    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(within(dialog).getByLabelText('Password')).toHaveFocus());
  });

  it('leaves the focus where the user put it while the new try runs', async () => {
    listSignInMethods.mockRejectedValueOnce(new Error('raw text'));
    open();
    const dialog = await screen.findByRole('dialog');
    const retry = await within(dialog).findByRole('button', { name: 'Try again' });
    await focusSettled();
    let answer!: (value: unknown) => void;
    listSignInMethods.mockReturnValueOnce(new Promise(resolve => (answer = resolve)));

    await userEvent.click(retry);
    const close = within(dialog).getByRole('button', { name: 'Close' });
    close.focus();
    answer({ identities: [], hasPassword: true });

    expect(await within(dialog).findByLabelText('Password')).toBeInTheDocument();
    expect(close).toHaveFocus();
  });

  it('scrolls to "Try again" when the error does not fit in the dialog', async () => {
    // jsdom has no layout: a dialog of 700 px, and a button that ends at 740 px.
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(700);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(740);
    let refuse!: (reason: unknown) => void;
    listSignInMethods.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
    open();
    const dialog = await screen.findByRole('dialog');
    await focusSettled();
    expect(dialog.scrollTop).toBe(0);

    refuse(new Error('raw text'));
    await within(dialog).findByRole('button', { name: 'Try again' });

    await waitFor(() => expect(dialog.scrollTop).toBe(48));
    vi.restoreAllMocks();
  });

  it('has no link to the export: the account page is out of reach', async () => {
    open();

    await screen.findByRole('dialog');
    expect(screen.queryByRole('link', { name: 'Download my data first' })).not.toBeInTheDocument();
  });
});
