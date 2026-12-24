import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { expectNoLayoutShift } from '@test/layout.ts';
import { render } from '@test/render.ts';
import SubmitButton from './SubmitButton.svelte';
import Fixture from './SubmitButton.fixture.svelte';

const button = (name = 'Save') => screen.getByRole('button', { name });

describe('SubmitButton', () => {
  it('submits its form one time on a double click', async () => {
    const onSubmit = vi.fn();
    render(Fixture, { onSubmit });

    await userEvent.dblClick(button());

    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it('calls its own handler one time on a double click, with no form', async () => {
    const onclick = vi.fn();
    render(SubmitButton, { label: 'Add', onclick });

    await userEvent.dblClick(button('Add'));

    expect(button('Add')).toHaveAttribute('type', 'button');
    expect(onclick).toHaveBeenCalledOnce();
  });

  it('keeps the focus, its name and its place while the call runs, and submits nothing', async () => {
    const onSubmit = vi.fn();
    const { rerender } = render(Fixture, { onSubmit });
    button().focus();

    await expectNoLayoutShift(() => rerender({ pending: true }), button('After'));

    expect(button()).toHaveFocus();
    expect(button()).toHaveAttribute('aria-busy', 'true');
    expect(document.querySelector('svg.animate-spin')).not.toBeNull();
    await userEvent.keyboard('{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('keeps the room of the icon that the spinner hides', () => {
    render(Fixture, { withIcon: true, pending: true });

    expect(document.querySelector('svg.lucide-save')).toHaveClass('opacity-0');
  });

  it('changes its text and shows no spinner with a pending label', async () => {
    const { rerender } = render(Fixture, { pendingLabel: 'Saving...' });

    await expectNoLayoutShift(() => rerender({ pending: true }), button('After'));

    expect(button('Saving...')).toHaveAttribute('aria-disabled', 'true');
    expect(document.querySelector('svg.animate-spin')).toBeNull();
  });

  it('is off without the right to submit', () => {
    render(Fixture, { blocked: true });

    expect(button()).toBeDisabled();
  });
});
