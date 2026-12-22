import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import PencilIcon from '@lucide/svelte/icons/pencil';
import { findTooltip, render } from '@test/render.ts';
import IconButton from './IconButton.svelte';

describe('IconButton', () => {
  it('is findable by the tooltip text, which is its accessible name', () => {
    render(IconButton, { icon: PencilIcon, tooltip: 'Edit secret' });

    // The hidden label: a closed tooltip gives the button no name.
    expect(screen.getByRole('button', { name: 'Edit secret' })).toBeInTheDocument();
  });

  it('takes a longer name for a screen reader, and keeps the tooltip short', async () => {
    render(IconButton, { icon: PencilIcon, tooltip: 'Edit', label: 'Edit API_KEY' });

    await userEvent.hover(screen.getByRole('button', { name: 'Edit API_KEY' }));

    expect((await findTooltip()).textContent?.trim()).toBe('Edit');
  });

  it('opens its tooltip on hover', async () => {
    render(IconButton, { icon: PencilIcon, tooltip: 'Edit secret' });

    await userEvent.hover(screen.getByRole('button', { name: 'Edit secret' }));

    expect(await findTooltip()).toHaveTextContent('Edit secret');
  });

  it('fires its click handler', async () => {
    const onclick = vi.fn();
    render(IconButton, { icon: PencilIcon, tooltip: 'Edit secret', onclick });

    await userEvent.click(screen.getByRole('button', { name: 'Edit secret' }));

    expect(onclick).toHaveBeenCalledOnce();
  });

  it('does not fire when disabled', async () => {
    const onclick = vi.fn();
    render(IconButton, { icon: PencilIcon, tooltip: 'Edit secret', disabled: true, onclick });

    await userEvent.click(screen.getByRole('button', { name: 'Edit secret' }));

    expect(onclick).not.toHaveBeenCalled();
  });

  it('is red when it deletes, as a destructive menu item and a destructive button are', () => {
    render(IconButton, { icon: PencilIcon, tooltip: 'Delete secret', variant: 'destructive' });

    const button = screen.getByRole('button', { name: 'Delete secret' });
    expect(button).toHaveAttribute('data-variant', 'destructive');
    expect(button).toHaveClass('text-destructive');
    expect(button).not.toHaveClass('hover:text-primary');
  });

  it('is not red by default', () => {
    render(IconButton, { icon: PencilIcon, tooltip: 'Edit secret' });

    const button = screen.getByRole('button', { name: 'Edit secret' });
    expect(button).toHaveAttribute('data-variant', 'default');
    expect(button).not.toHaveClass('text-destructive');
  });

  it('marks itself busy and stops responding while the action runs', async () => {
    const onclick = vi.fn();
    render(IconButton, { icon: PencilIcon, tooltip: 'Edit secret', busy: true, onclick });

    const button = screen.getByRole('button', { name: 'Edit secret' });
    expect(button).toHaveAttribute('aria-busy', 'true');

    await userEvent.click(button);

    expect(onclick).not.toHaveBeenCalled();
  });
});
