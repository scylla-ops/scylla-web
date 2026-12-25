import { describe, it, expect, vi, afterEach } from 'vitest';
import { tick } from 'svelte';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { leaves } from '@test/layout.ts';
import { render } from '@test/render.ts';
import { knownAddress } from '../known-address.state.svelte.ts';
import LoginForm from './LoginForm.svelte';

afterEach(() => knownAddress.forget());

describe('LoginForm', () => {
  it('the password field masks its input', () => {
    render(LoginForm, { handleSubmit: vi.fn() });
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
  });

  it('shows the typed password on request and hides it again', async () => {
    const user = userEvent.setup();
    render(LoginForm, { handleSubmit: vi.fn() });
    const field = screen.getByLabelText('Password');

    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(field).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(field).toHaveAttribute('type', 'password');
  });

  it('says on an empty submit which fields to fill, focuses the first, and sends nothing', async () => {
    const handleSubmit = vi.fn();
    const user = userEvent.setup();
    render(LoginForm, { handleSubmit });
    const identifier = screen.getByLabelText('Email or username');

    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(identifier).toHaveAccessibleDescription('Fill in this field.');
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Fill in this field.');
    await vi.waitFor(() => expect(identifier).toHaveFocus());
    expect(handleSubmit).not.toHaveBeenCalled();
  });

  it('submitting calls handleSubmit with the identifier and password', async () => {
    const handleSubmit = vi.fn();
    const user = userEvent.setup();
    render(LoginForm, { handleSubmit });

    await user.type(screen.getByLabelText('Email or username'), 'ravenne');
    await user.type(screen.getByLabelText('Password'), 'hunter2');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(handleSubmit).toHaveBeenCalledWith('ravenne', 'hunter2');
  });

  it('isPending stops the Sign in button', () => {
    render(LoginForm, { handleSubmit: vi.fn(), isPending: true });
    expect(screen.getByRole('button', { name: 'Sign in' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });

  it('lets the browser fill the saved account', () => {
    render(LoginForm, { handleSubmit: vi.fn() });

    expect(screen.getByLabelText('Email or username')).toHaveAttribute('autocomplete', 'username');
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'current-password');
  });

  it('links to the password reset, right under the password field', () => {
    render(LoginForm, { handleSubmit: vi.fn() });

    expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });

  it('gives the focus back to the password after a refusal, when the call took it off the page', async () => {
    const { rerender } = render(LoginForm, { handleSubmit: vi.fn() });
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await rerender({ isPending: true });
    // What a browser does with a field that goes off.
    screen.getByLabelText('Password').blur();

    await rerender({ isPending: false });

    expect(screen.getByLabelText('Password')).toHaveFocus();
  });

  it('leaves the focus on another control after a refusal', async () => {
    const { rerender } = render(LoginForm, { handleSubmit: vi.fn() });
    await rerender({ isPending: true });
    const link = screen.getByRole('link', { name: 'Forgot password?' });
    link.focus();

    await rerender({ isPending: false });

    expect(link).toHaveFocus();
  });

  it('opens on the email, with no way to clear it, when no address is known', () => {
    render(LoginForm, { handleSubmit: vi.fn() });

    expect(screen.getByLabelText('Email or username')).toHaveValue('');
    expect(screen.getByLabelText('Email or username')).toHaveFocus();
    expect(screen.queryByText('Not you?')).not.toBeInTheDocument();
  });

  describe('with a known address', () => {
    const ADDRESS = 'ada@example.com';
    const open = (props: { handleSubmit?: () => void; isPending?: boolean } = {}) => {
      knownAddress.remember(ADDRESS);
      return render(LoginForm, { handleSubmit: vi.fn(), ...props });
    };
    const identifier = () => screen.getByLabelText('Email or username');
    const password = () => screen.getByLabelText('Password');
    const notYou = () => screen.queryByRole('button', { name: 'Not you? Clear the address' });

    it('fills in the address, and waits for the password only', async () => {
      const handleSubmit = vi.fn();
      open({ handleSubmit });

      expect(identifier()).toHaveValue(ADDRESS);
      expect(identifier()).toHaveAttribute('autocomplete', 'username');
      expect(identifier()).toBeEnabled();
      expect(identifier()).not.toHaveAttribute('readonly');
      expect(password()).toHaveAttribute('autocomplete', 'current-password');
      expect(password()).toHaveFocus();
      expect(document.querySelector('[data-slot="field-message"]')).toBeNull();

      await userEvent.keyboard('hunter22{Enter}');

      expect(handleSubmit).toHaveBeenCalledExactlyOnceWith(ADDRESS, 'hunter22');
    });

    it('"Not you?" empties the two fields, focuses the email, and the app forgets the address', async () => {
      open();
      await userEvent.type(password(), 'hunter22');

      const button = notYou()!;
      await userEvent.click(button);

      expect(identifier()).toHaveValue('');
      expect(identifier()).toHaveFocus();
      expect(password()).toHaveValue('');
      expect(screen.queryByText('Fill in this field.')).not.toBeInTheDocument();
      expect(knownAddress.value).toBeUndefined();
      expect(leaves(button)).toBe(true);
    });

    it('"Not you?" shows no message after a submit that the form refused', async () => {
      open();
      await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
      expect(password()).toHaveAccessibleDescription('Fill in this field.');

      await userEvent.click(notYou()!);

      expect(identifier()).toHaveFocus();
      for (const field of [identifier(), password()]) {
        expect(field).not.toHaveAttribute('aria-invalid');
      }
    });

    it('shows "Not you?" only while the field holds the address, and keeps its place', async () => {
      open();
      await userEvent.type(password(), 'hunter22');

      await userEvent.type(identifier(), 'x');
      expect(leaves(notYou()!)).toBe(true);
      expect(screen.getAllByText('Not you?')[0]).toHaveAttribute('aria-hidden', 'true');
      expect(password()).toHaveValue('hunter22');

      await userEvent.type(identifier(), '{Backspace}');
      expect(leaves(notYou()!)).toBe(false);
    });

    it('stops "Not you?" while the call runs', () => {
      open({ isPending: true });

      expect(notYou()).toBeDisabled();
    });

    it('does not change an open form when the app learns another address', async () => {
      open();

      knownAddress.remember('grace@example.com');
      await tick();

      expect(identifier()).toHaveValue(ADDRESS);
      expect(notYou()).toBeInTheDocument();
    });
  });
});
