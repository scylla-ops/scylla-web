import { describe, it, expect } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { render } from '@test/render.ts';
import DialogFixture from './dialog.fixture.svelte';

describe('Dialog', () => {
  it('renders nothing until the trigger is used', () => {
    render(DialogFixture);

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens on the trigger, titled and described', async () => {
    render(DialogFixture);

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));

    const dialog = await screen.findByRole('dialog');
    // Both come from the primitive's own `aria-labelledby`/`aria-describedby`
    // wiring: the title and description must be bits-ui's, not plain divs.
    expect(dialog).toHaveAccessibleName('Create a secret');
    expect(dialog).toHaveAccessibleDescription('It will be available to every pipeline.');
  });

  it('gives its close button an accessible name, which the icon alone does not', async () => {
    render(DialogFixture);

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    await screen.findByRole('dialog');

    // A target of 24 px, with the icon of 16 px at 16 px from the corner.
    expect(screen.getByRole('button', { name: 'Close' })).toHaveClass('size-6', 'top-3', 'right-3');
  });

  it('shows the note of its footer last in the DOM: above the stacked buttons, first in a row', async () => {
    render(DialogFixture, { note: 'Step 1 of 3' });

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    const footer = (await screen.findByRole('dialog')).querySelector('[data-slot=dialog-footer]');

    const note = screen.getByText('Step 1 of 3');
    expect(note).toHaveAttribute('data-slot', 'dialog-footer-note');
    expect(footer?.lastElementChild).toBe(note);
    expect(note.className).toContain('sm:order-first');
    expect(note.className).toContain('text-xs');
  });

  it('centers the note of its footer on a phone, as the title, and puts it on the left from 640 px', async () => {
    render(DialogFixture, { note: 'Step 1 of 3' });

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    await screen.findByRole('dialog');
    const { className } = screen.getByText('Step 1 of 3');
    expect(className).toContain('text-center');
    expect(className).toContain('sm:text-left');
  });

  it('shows no note in its footer when none is given', async () => {
    render(DialogFixture);

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = await screen.findByRole('dialog');

    expect(dialog.querySelector('[data-slot=dialog-footer-note]')).toBeNull();
  });

  it('keeps 8 px between the buttons of its footer, stacked or in a row', async () => {
    render(DialogFixture);

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    const footer = (await screen.findByRole('dialog')).querySelector('[data-slot=dialog-footer]');

    expect(footer?.className).toContain('gap-2');
    expect(footer?.className).not.toContain('space-x-2');
  });

  it('is a card on a phone too: 16 px from each side of the view without its scroll bar, with the radius of a desktop', async () => {
    render(DialogFixture);

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    const { className } = await screen.findByRole('dialog');

    expect(className).toContain('w-[calc(100%-2rem)]');
    expect(className).not.toContain('100vw');
    expect(className).toMatch(/(?:^|\s)rounded-xl(?:\s|$)/);
    expect(className).not.toContain('sm:rounded-xl');
  });

  it('keeps a long word with no space inside its card, with the buttons: one column that does not grow, and a text that breaks', async () => {
    render(DialogFixture);

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = await screen.findByRole('dialog');

    expect(dialog).toHaveClass('grid', 'grid-cols-[minmax(0,1fr)]', 'break-words');
  });

  it('keeps its title clear of the close button: room on the two sides of a phone, on the right from 640 px up', async () => {
    render(DialogFixture);

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    const header = (await screen.findByRole('dialog')).querySelector('[data-slot=dialog-header]');

    expect(header?.className).toMatch(/(?:^|\s)px-6(?:\s|$)/);
    expect(header?.className).toMatch(/(?:^|\s)sm:pl-0(?:\s|$)/);
    expect(header?.className).not.toMatch(/(?:^|\s)sm:pr-/);
  });

  it('closes on its close button', async () => {
    render(DialogFixture);

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    await screen.findByRole('dialog');

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('closes on Escape', async () => {
    render(DialogFixture);

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    await screen.findByRole('dialog');

    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('gives the page back to the pointer when it closes, before its exit animation ends', async () => {
    render(DialogFixture);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    await screen.findByRole('dialog');
    await waitFor(() => expect(document.body.style.pointerEvents).toBe('none'));

    // `fireEvent`: no timer runs between the close and the check, so no frame ends the animation.
    await fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(document.body.style.pointerEvents).toBe('');
  });
});
