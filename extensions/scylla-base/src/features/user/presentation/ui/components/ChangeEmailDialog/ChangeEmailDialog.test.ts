import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';
import ChangeEmailDialog from './ChangeEmailDialog.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const PASSWORD = 'Your password';

let teardown: Array<() => void> = [];
let listSignInMethods: ReturnType<typeof vi.fn>;
let requestEmailChange: ReturnType<typeof vi.fn>;

const open = async () => {
  render(ChangeEmailDialog, { open: true, setOpen: vi.fn() });
  const dialog = await screen.findByRole('dialog', { name: 'Change the email' });
  await focusSettled();
  return within(dialog);
};

beforeEach(() => {
  listSignInMethods = vi.fn().mockResolvedValue({ identities: [], hasPassword: true });
  requestEmailChange = vi.fn().mockResolvedValue(undefined);
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({ user: { userRepository: { listSignInMethods, requestEmailChange } } }),
  ];
});

afterEach(() => teardown.forEach(restore => restore()));

describe('ChangeEmailDialog', () => {
  it('asks for the new email and the password of the account', async () => {
    const dialog = await open();
    const user = userEvent.setup();

    await user.type(await dialog.findByLabelText('New email'), 'ada@new.example');
    await user.type(dialog.getByLabelText(PASSWORD), 'my-password');
    await user.click(dialog.getByRole('button', { name: 'Send the link' }));

    await waitFor(() =>
      expect(requestEmailChange).toHaveBeenCalledWith('ada@new.example', 'my-password'),
    );
  });

  it('has no form while it does not know if the account has a password, then follows the account', async () => {
    listSignInMethods.mockRejectedValueOnce(new Error('raw text'));
    listSignInMethods.mockResolvedValue({ identities: [], hasPassword: false });
    const dialog = await open();

    const alert = await dialog.findByRole('alert');
    expect(within(alert).getByText("We couldn't load the ways to sign in")).toBeInTheDocument();
    expect(dialog.queryByLabelText(PASSWORD)).not.toBeInTheDocument();
    expect(dialog.queryByRole('button', { name: 'Send the link' })).not.toBeInTheDocument();

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await dialog.findByLabelText('New email')).toBeInTheDocument();
    expect(dialog.queryByLabelText(PASSWORD)).not.toBeInTheDocument();
  });

  it('gives the focus of "Try again" to the first field when the form takes its place', async () => {
    listSignInMethods.mockRejectedValueOnce(new Error('raw text'));
    const dialog = await open();
    (await dialog.findByRole('button', { name: 'Try again' })).focus();

    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(dialog.getByLabelText('New email')).toHaveFocus());
  });
});
