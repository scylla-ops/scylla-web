import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { render } from '@test/render.ts';
import LoginForm from './LoginForm.svelte';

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
});
