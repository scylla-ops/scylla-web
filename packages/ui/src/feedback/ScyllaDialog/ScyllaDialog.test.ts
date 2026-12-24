import { afterEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { expectNoLayoutShift } from '@test/layout.ts';
import { dialogHoldStore } from '../../stores/index.ts';
import ScyllaDialog from './ScyllaDialog.fixture.svelte';
import ScyllaDialogScreens from './ScyllaDialogScreens.fixture.svelte';
import ScyllaDialogFooter from './ScyllaDialogFooter.fixture.svelte';

const closed = () =>
  waitFor(() => {
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.style.pointerEvents).toBe('');
  });

describe('ScyllaDialog', () => {
  afterEach(() => {
    dialogHoldStore.setState({ held: false });
    vi.restoreAllMocks();
  });

  it('keeps its top edge at one place, whatever its height, when it is stable', () => {
    render(ScyllaDialog, { stable: 37 });

    const { className } = screen.getByRole('dialog');
    expect(className).toContain('translate-y-0');
    expect(className).not.toContain('translate-y-[-50%]');
    const { style } = screen.getByRole('dialog');
    expect(style.top).toContain('18.5rem');
    expect(style.getPropertyValue('--dialog-stable')).toContain('37rem');
  });

  it('ends 16 px or more above the bottom of a short screen when it is stable', () => {
    render(ScyllaDialog, { stable: 42 });

    const { style } = screen.getByRole('dialog');
    // The room under its top edge, less 16 px; the stable height does not go past it. jsdom
    // writes the expression again in its own form.
    expect(style.maxHeight).toMatch(/^calc\(.*100dvh.*1rem.*max\(1rem, 50dvh - 21rem\)/);
    expect(style.getPropertyValue('--dialog-stable')).toBe(
      'min(42rem, calc(100dvh - max(1rem, calc(50dvh - 21rem)) - 1rem))',
    );
  });

  it('takes all the room under its top edge below 640 px, and its stable height from 640 px up', () => {
    render(ScyllaDialog, { stable: 42 });

    const { style, className } = screen.getByRole('dialog');
    // Below 640 px the card is narrower than at 1280 px, where `stable` is measured: its bottom
    // edge stays 16 px above the bottom of the screen at each step, and the body scrolls.
    expect(style.getPropertyValue('--dialog-room')).toBe(
      'calc(100dvh - max(1rem, calc(50dvh - 21rem)) - 1rem)',
    );
    expect(style.minHeight).toBe('');
    expect(className).toContain('min-h-(--dialog-room)');
    expect(className).toContain('sm:min-h-(--dialog-stable)');
  });

  it('sets no height and no height variable when it is not stable', () => {
    render(ScyllaDialog);

    const { style, className } = screen.getByRole('dialog');
    expect(style.top).toBe('max(1rem, 10dvh)');
    expect(style.getPropertyValue('--dialog-room')).toBe('');
    expect(className).not.toContain('min-h-(--dialog-room)');
  });

  it('is a column that pushes its footer to the bottom when it is stable', () => {
    render(ScyllaDialog, { stable: 37 });

    const { className } = screen.getByRole('dialog');
    expect(className).toContain('flex-col');
    expect(className).toContain('[&_[data-slot=dialog-footer]]:mt-auto');
  });

  it('is 512 px wide from 640 px up by default: the width of a form', () => {
    render(ScyllaDialog);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('data-size', 'lg');
    expect(dialog.className).toContain('sm:max-w-lg');
  });

  it.each([
    ['md', 'sm:max-w-md'],
    ['xl', 'sm:max-w-xl'],
    ['2xl', 'sm:max-w-2xl'],
    ['4xl', 'sm:max-w-4xl'],
  ] as const)('takes the width of the size %s from 640 px up', (size, width) => {
    render(ScyllaDialog, { size });

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('data-size', size);
    expect(dialog.className).toContain(width);
    expect(dialog.className).not.toContain('sm:max-w-lg');
  });

  it('takes no Escape while the dialogs are held, and hides its close button', async () => {
    render(ScyllaDialog);
    dialogHoldStore.setState({ held: true });

    await userEvent.keyboard('{Escape}');

    const dialog = screen.getByRole('dialog');
    await waitFor(() => expect(dialog.className).toContain('[&>button]:hidden'));
    expect(dialog.className).toContain('[&_[data-dialog-dismiss]]:hidden');
  });

  it('tells the holder when an Escape is refused', async () => {
    const onBlocked = vi.fn();
    render(ScyllaDialog);
    dialogHoldStore.setState({ held: true, onBlocked });

    await userEvent.keyboard('{Escape}');

    expect(onBlocked).toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    dialogHoldStore.setState({ held: false, onBlocked: undefined });
  });

  it('closes on Escape again once the hold ends', async () => {
    render(ScyllaDialog);
    dialogHoldStore.setState({ held: true });
    dialogHoldStore.setState({ held: false });

    await userEvent.keyboard('{Escape}');

    await closed();
  });

  it('gives its data attributes to the box of the dialog', () => {
    render(ScyllaDialog, { 'data-mark': 'here' });

    expect(screen.getByRole('dialog')).toHaveAttribute('data-mark', 'here');
  });

  it('closes on its close button', async () => {
    render(ScyllaDialog);

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));

    await closed();
  });

  it('closes on Escape', async () => {
    render(ScyllaDialog);

    await userEvent.keyboard('{Escape}');

    await closed();
  });

  it('closes from a button of its content', async () => {
    render(ScyllaDialog);

    await userEvent.click(screen.getByRole('button', { name: 'Done' }));

    await closed();
  });

  it('opens again after a close, with its content reset', async () => {
    render(ScyllaDialog);
    await userEvent.type(screen.getByRole('textbox', { name: 'Email' }), 'ada@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await closed();

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));

    expect(await screen.findByRole('textbox', { name: 'Email' })).toHaveValue('');
  });

  it('stays open on Escape when it is not dismissible', async () => {
    render(ScyllaDialog, { dismissible: false });

    await userEvent.keyboard('{Escape}');

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('closes only on its close button when only the button may dismiss it', async () => {
    render(ScyllaDialog, { dismissible: 'button' });

    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));

    await closed();
  });

  it('keeps the text that the person typed: from the first character, only its buttons close it', async () => {
    render(ScyllaDialog);
    await userEvent.type(screen.getByRole('textbox', { name: 'Email' }), 'a');

    await userEvent.keyboard('{Escape}');
    await fireEvent.pointerDown(document.body);
    await fireEvent.click(document.body);
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveValue('a');

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await closed();
  });

  it('closes on Escape after a search, and at its next opening', async () => {
    render(ScyllaDialog);
    await userEvent.type(screen.getByRole('textbox', { name: 'Email' }), 'a');
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await closed();

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    await userEvent.type(await screen.findByRole('searchbox', { name: 'Search' }), 'a');
    await userEvent.keyboard('{Escape}');

    await closed();
  });

  it('stays open while its call runs: no Escape, no click outside, and the close button is off', async () => {
    render(ScyllaDialog, { dismissible: 'button', busy: true });
    const close = screen.getByRole('button', { name: 'Close' });

    await userEvent.keyboard('{Escape}');
    await fireEvent.pointerDown(document.body);
    expect(close).toBeDisabled();
    await userEvent.click(close);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('turns its close button off in its place, and on again when the call ends', async () => {
    const { rerender } = render(ScyllaDialog);
    const close = screen.getByRole('button', { name: 'Close' });
    const within = screen.getByRole('dialog');

    await expectNoLayoutShift(() => rerender({ busy: true }), close, { within, align: 'end' });
    expect(close).toBeDisabled();
    expect(within.className).not.toContain('[&>button]:hidden');

    await rerender({ busy: false });
    await userEvent.click(close);
    await closed();
  });

  it('opens with its first field out from under its sticky footer, 8 px above it', async () => {
    // jsdom has no layout: the edges of "Delete my account" on a phone, measured in a browser.
    const edges = [
      ['[data-slot=dialog-content]', 81, 794],
      ['[data-slot=dialog-footer]', 691, 795],
      ['input', 741, 773],
    ] as const;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const [, top, bottom] = edges.find(([selector]) => this.matches(selector)) ?? ['', 0, 0];
      return { top, bottom, height: bottom - top } as DOMRect;
    });

    render(ScyllaDialogFooter);

    const field = await screen.findByRole('textbox', { name: 'Password' });
    await waitFor(() => expect(field).toHaveFocus());
    expect(screen.getByRole('dialog').scrollTop).toBe(90);
  });

  it('keeps its main screen in one column that a long word does not make wider', () => {
    render(ScyllaDialogScreens);

    const main = screen.getByRole('dialog').querySelector('[data-screen=main]');
    expect(main?.firstElementChild).toHaveClass('grid', 'grid-cols-[minmax(0,1fr)]');
  });

  describe('with screens and a stable height', () => {
    const stackOf = () =>
      screen.getByRole('dialog').querySelector<HTMLElement>('[data-slot=screen-stack]');
    const mainScreen = () => stackOf()?.querySelector<HTMLElement>('[data-screen=main]');

    it('opens a second screen, and Escape goes back to the main one before it closes', async () => {
      render(ScyllaDialogScreens, { stable: 34 });

      await userEvent.click(screen.getByRole('button', { name: 'Open' }));
      expect(screen.getByRole('heading', { name: 'Details' })).toBeInTheDocument();
      expect(mainScreen()?.inert).toBe(true);

      await userEvent.keyboard('{Escape}');
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      await waitFor(() => expect(mainScreen()?.inert).toBe(false));

      await userEvent.keyboard('{Escape}');
      await closed();
    });

    it('gives the free height to the screens, and the main screen is the column of the footer', () => {
      render(ScyllaDialogScreens, { stable: 34 });

      const stack = stackOf();
      expect(stack).not.toBeNull();
      expect(stack?.className).toContain('flex-1');
      const footer = screen.getByRole('dialog').querySelector('[data-slot=dialog-footer]');
      expect(mainScreen()).toContainElement(footer as HTMLElement);
      expect(footer?.parentElement?.className).toContain('flex-col');
    });
  });
});
