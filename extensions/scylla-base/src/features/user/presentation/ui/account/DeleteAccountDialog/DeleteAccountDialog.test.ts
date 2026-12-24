import { describe, it, expect, vi } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { focusSettled, render } from '@test/render.ts';
import DeleteAccountDialog from './DeleteAccountDialog.svelte';

const base = {
  open: true,
  onOpenChange: vi.fn(),
  isPending: false,
  onConfirm: vi.fn(),
  hasPassword: true,
};

describe('DeleteAccountDialog', () => {
  it('asks for the current password, with its autocomplete value', async () => {
    render(DeleteAccountDialog, base);

    expect(await screen.findByLabelText('Password')).toHaveAttribute(
      'autocomplete',
      'current-password',
    );
  });

  it('confirms with the typed password', async () => {
    const onConfirm = vi.fn();
    render(DeleteAccountDialog, { ...base, onConfirm });
    await focusSettled();
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Password'), 'my-password');
    await user.click(screen.getByRole('button', { name: 'Delete my account' }));

    expect(onConfirm).toHaveBeenCalledWith('my-password');
  });

  it('asks for no password when the account has none, and still confirms', async () => {
    const onConfirm = vi.fn();
    render(DeleteAccountDialog, { ...base, onConfirm, hasPassword: false });
    await focusSettled();

    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete my account' }));

    expect(onConfirm).toHaveBeenCalledWith('');
  });

  it('has no form while the page does not know if the account has a password', async () => {
    const { rerender } = render(DeleteAccountDialog, { ...base, hasPassword: undefined });

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('status', { name: 'Loading…' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete my account' })).not.toBeInTheDocument();

    const onRetry = vi.fn();
    await rerender({ signInMethodsFailure: { message: 'nope', retrying: false, onRetry } });
    const alert = await within(dialog).findByRole('alert');
    expect(within(alert).getByText("We couldn't load the ways to sign in")).toBeInTheDocument();
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();

    await rerender({ signInMethodsFailure: undefined, hasPassword: true });
    expect(await screen.findByLabelText('Password')).toBeInTheDocument();
  });

  it('shows the refusal of the server', async () => {
    render(DeleteAccountDialog, { ...base, refusal: 'Wrong password' });

    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong password');
  });

  it('tells what the deletion removes and what stays', async () => {
    render(DeleteAccountDialog, base);

    expect(await screen.findByText('Deleted immediately')).toBeInTheDocument();
    expect(screen.getByText('Your personal tokens and your roles')).toBeInTheDocument();
    expect(screen.getByText('What stays')).toBeInTheDocument();
    expect(
      screen.getByText('The workspaces that you share stay with their other owners'),
    ).toBeInTheDocument();
  });

  it('tells that the proof of the accepted terms stays for 5 years', async () => {
    render(DeleteAccountDialog, base);

    expect(
      await screen.findByText(
        'The proof that you accepted the terms (account id, a hash of your email, version, method and date) stays for 5 years after the deletion',
      ),
    ).toBeInTheDocument();
  });

  it('links to the export of the data, and closes on that link', async () => {
    const onOpenChange = vi.fn();
    render(DeleteAccountDialog, { ...base, onOpenChange });
    const link = await screen.findByRole('link', { name: 'Download my data first' });
    link.addEventListener('click', event => event.preventDefault());

    await userEvent.click(link);

    expect(link).toHaveAttribute('href', 'privacy');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('can be cancelled', async () => {
    const onOpenChange = vi.fn();
    render(DeleteAccountDialog, { ...base, onOpenChange });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('marks its Cancel as a control that closes the dialog', async () => {
    render(DeleteAccountDialog, base);

    expect(await screen.findByRole('button', { name: 'Cancel' })).toHaveAttribute(
      'data-dialog-dismiss',
    );
  });
});
