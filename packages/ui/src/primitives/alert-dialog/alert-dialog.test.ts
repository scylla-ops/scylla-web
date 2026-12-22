import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { render } from '@test/render.ts';
import AlertDialogFixture from './alert-dialog.fixture.svelte';

describe('AlertDialog', () => {
  it('renders nothing when closed', () => {
    render(AlertDialogFixture, { open: false });

    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('is an alertdialog, not a dialog', async () => {
    render(AlertDialogFixture, { open: true });

    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveAccessibleName('Are you absolutely sure?');
    expect(dialog).toHaveAccessibleDescription('This action cannot be undone.');
  });

  it('calls onContinue from the action button', async () => {
    const onContinue = vi.fn();
    render(AlertDialogFixture, { open: true, onContinue });

    await userEvent.click(await screen.findByRole('button', { name: 'Continue' }));

    expect(onContinue).toHaveBeenCalledOnce();
  });

  it('stays open after Continue, so a pending mutation is not dismissed', async () => {
    render(AlertDialogFixture, { open: true, onContinue: vi.fn() });

    await userEvent.click(await screen.findByRole('button', { name: 'Continue' }));

    // The parent owns `open`. bits-ui's own Action would have closed it here,
    // which is why the port uses plain buttons.
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('calls onCancel from the cancel button', async () => {
    const onCancel = vi.fn();
    render(AlertDialogFixture, { open: true, onCancel });

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('keeps 8 px between its buttons with the gap of the footer, not a margin of Cancel', async () => {
    render(AlertDialogFixture, { open: true });

    const cancel = await screen.findByRole('button', { name: 'Cancel' });
    const footer = screen.getByRole('alertdialog').querySelector('[data-slot=alert-dialog-footer]');

    expect(footer?.className).toContain('gap-2');
    expect(footer?.className).not.toContain('space-x-2');
    expect(cancel.className).not.toMatch(/(?:^|\s)(?:sm:)?mt-/);
  });

  it('is a card on a phone too: 16 px from each side of the view without its scroll bar, with the radius of a desktop', async () => {
    render(AlertDialogFixture, { open: true });

    const { className } = await screen.findByRole('alertdialog');

    expect(className).toContain('w-[calc(100%-2rem)]');
    expect(className).not.toContain('100vw');
    expect(className).toMatch(/(?:^|\s)rounded-xl(?:\s|$)/);
    expect(className).not.toContain('sm:rounded-xl');
  });

  it('keeps a long word with no space inside its card, with the buttons: one column that does not grow, and a text that breaks', async () => {
    render(AlertDialogFixture, { open: true });

    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveClass('grid', 'grid-cols-[minmax(0,1fr)]', 'break-words');
  });

  it('scrolls inside its card when its body is taller than the screen, as a dialog does', async () => {
    render(AlertDialogFixture, { open: true });

    const { className } = await screen.findByRole('alertdialog');

    expect(className).toContain('max-h-[calc(100dvh-2rem)]');
    expect(className).toMatch(/(?:^|\s)overflow-y-auto(?:\s|$)/);
  });

  it('disables both buttons while the operation runs', async () => {
    render(AlertDialogFixture, { open: true, isLoading: true });

    expect(await screen.findByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  });

  it('gives the page back to the pointer when it closes, before its exit animation ends', async () => {
    const { rerender } = render(AlertDialogFixture, { open: true });
    await screen.findByRole('alertdialog');
    await waitFor(() => expect(document.body.style.pointerEvents).toBe('none'));

    await rerender({ open: false });

    // No frame has run yet: the closing dialog is still on the page, for its animation.
    expect(document.body.style.pointerEvents).toBe('');
  });

  it('does not dismiss on a click outside, unlike a plain dialog', async () => {
    render(AlertDialogFixture, { open: true });
    await screen.findByRole('alertdialog');

    // `fireEvent`, not `userEvent`: the open dialog puts `pointer-events: none`
    // on `<body>`, which userEvent refuses to click through. The dismiss layer
    // listens for a document-level `pointerdown`, so that is what an outside
    // click is from its point of view.
    await fireEvent.pointerDown(document.body);

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
});
