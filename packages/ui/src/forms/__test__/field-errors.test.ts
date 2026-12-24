import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { render } from '@test/render.ts';
import Fixture from './field-errors.fixture.svelte';

const send = () => userEvent.click(screen.getByRole('button', { name: 'Send' }));
const name = () => screen.getByLabelText('Name');

describe('createFieldErrors', () => {
  it('shows no message before the first check', async () => {
    render(Fixture, { onSend: vi.fn() });

    await userEvent.click(name());
    await userEvent.tab();

    expect(screen.queryByText('Type a name.')).toBeNull();
  });

  it('shows each message on a check, focuses the first wrong field and sends nothing', async () => {
    const onSend = vi.fn();
    render(Fixture, { onSend });

    await send();

    expect(name()).toHaveAccessibleDescription('Type a name.');
    expect(screen.getByText('Choose a color.')).toBeInTheDocument();
    await vi.waitFor(() => expect(name()).toHaveFocus());
    expect(onSend).not.toHaveBeenCalled();
  });

  it('drops the message of a corrected field at once, and focuses the next one on a new check', async () => {
    const onSend = vi.fn();
    render(Fixture, { onSend });
    await send();

    await userEvent.type(name(), 'web');
    expect(name()).not.toHaveAttribute('aria-invalid');

    await send();
    // In a group, the first control that the keyboard reaches.
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Blue' })).toHaveFocus());

    await userEvent.click(screen.getByRole('button', { name: 'Blue' }));
    await send();
    expect(onSend).toHaveBeenCalledOnce();
  });

  it('does not focus a field in an inert part', async () => {
    render(Fixture, { onSend: vi.fn() });
    // jsdom does not reflect the `inert` property to its attribute.
    name().parentElement?.setAttribute('inert', '');

    await send();

    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Blue' })).toHaveFocus());
  });

  it('hides the messages on a reset', async () => {
    render(Fixture, { onSend: vi.fn() });
    await send();

    await userEvent.click(screen.getByRole('button', { name: 'Reset' }));

    expect(name()).not.toHaveAttribute('aria-invalid');
  });
});
