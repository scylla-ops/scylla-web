import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEvent, fireEvent, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { expectNoLayoutShift } from '@test/layout.ts';
import { render } from '@test/render.ts';
import SearchField from './SearchField.svelte';
import SearchFieldFixture from './SearchField.fixture.svelte';

// An `out:` transition of jsdom never ends: with reduced motion, it has no duration.
const setReducedMotion = () => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)',
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
};

const field = () => screen.getByRole('searchbox', { name: 'Search the runners' });
const clearButton = () => screen.queryByRole('button', { name: 'Clear search' });

describe('SearchField', () => {
  beforeEach(setReducedMotion);
  afterEach(() => vi.restoreAllMocks());

  it('is a search box named by its label, with no autocomplete', () => {
    render(SearchField, { label: 'Search the runners', placeholder: 'Search by name' });

    expect(field()).toHaveAttribute('type', 'search');
    expect(field()).toHaveAttribute('placeholder', 'Search by name');
    expect(field()).toHaveAttribute('autocomplete', 'off');
    expect(field().closest('[data-slot="search-field"]')).not.toBeNull();
  });

  it('shows the clear button only while the field has text', async () => {
    render(SearchFieldFixture);
    expect(clearButton()).not.toBeInTheDocument();

    await userEvent.type(field(), 'web');

    expect(clearButton()).toBeInTheDocument();
  });

  it('clears the text on Escape and keeps the focus in the field', async () => {
    const onInput = vi.fn();
    render(SearchFieldFixture, { onInput });
    await userEvent.type(field(), 'web');

    await userEvent.keyboard('{Escape}');

    expect(field()).toHaveValue('');
    expect(field()).toHaveFocus();
    expect(screen.getByTestId('text')).toHaveTextContent('');
    expect(onInput).toHaveBeenLastCalledWith('');
    await waitFor(() => expect(clearButton()).not.toBeInTheDocument());
  });

  it('takes the default action of Escape only when it clears the text', async () => {
    render(SearchFieldFixture, { value: 'web' });

    const clearing = createEvent.keyDown(field(), { key: 'Escape' });
    await fireEvent(field(), clearing);
    expect(clearing.defaultPrevented).toBe(true);

    const next = createEvent.keyDown(field(), { key: 'Escape' });
    await fireEvent(field(), next);
    expect(next.defaultPrevented).toBe(false);
  });

  it('keeps the text on an Escape that cancels the composition of an input method', async () => {
    render(SearchFieldFixture, { value: 'web' });

    await fireEvent.keyDown(field(), { key: 'Escape', isComposing: true });
    await fireEvent.keyDown(field(), { key: 'Escape', keyCode: 229 });

    expect(field()).toHaveValue('web');
  });

  it('clears the text with its button and gives the focus back to the field', async () => {
    render(SearchFieldFixture, { value: 'web' });

    await userEvent.click(clearButton()!);

    expect(field()).toHaveValue('');
    expect(field()).toHaveFocus();
  });

  it('calls onClear for a clear, and onInput for each typed change', async () => {
    const onInput = vi.fn();
    const onClear = vi.fn();
    render(SearchFieldFixture, { onInput, onClear });

    await userEvent.type(field(), 'ab');
    expect(onInput).toHaveBeenNthCalledWith(1, 'a');
    expect(onInput).toHaveBeenNthCalledWith(2, 'ab');

    await userEvent.click(clearButton()!);
    expect(onClear).toHaveBeenCalledOnce();
    expect(onInput).toHaveBeenCalledTimes(2);
  });

  it('lets Escape go on when the field is empty', async () => {
    const onWindowKey = vi.fn();
    window.addEventListener('keydown', onWindowKey);
    render(SearchFieldFixture);
    field().focus();

    await userEvent.keyboard('{Escape}');

    expect(onWindowKey).toHaveBeenCalledOnce();
    expect(onWindowKey.mock.calls[0]?.[0]).toHaveProperty('defaultPrevented', false);
    window.removeEventListener('keydown', onWindowKey);
  });

  it('runs the keydown of the caller first, and a prevented key stops there', async () => {
    const onkeydown = vi.fn((event: KeyboardEvent) => event.preventDefault());
    render(SearchFieldFixture, { value: 'web', onkeydown });
    field().focus();

    await userEvent.keyboard('{Escape}');

    expect(onkeydown).toHaveBeenCalled();
    expect(field()).toHaveValue('web');
  });

  it('gives the focus to the field on "/" from the page, with the shortcut set', async () => {
    render(SearchFieldFixture, { shortcut: true });
    expect(field()).toHaveAttribute('aria-keyshortcuts', '/');

    await userEvent.keyboard('/');

    expect(field()).toHaveFocus();
    // The key gives the focus: it does not type a "/" in the field.
    expect(field()).toHaveValue('');
  });

  it('takes no "/" from a text field, with a modifier, or with no shortcut', async () => {
    const { unmount } = render(SearchFieldFixture, { shortcut: true });
    await userEvent.click(screen.getByRole('textbox', { name: 'Note' }));
    await userEvent.keyboard('/');
    expect(screen.getByRole('textbox', { name: 'Note' })).toHaveFocus();
    expect(screen.getByRole('textbox', { name: 'Note' })).toHaveValue('/');

    screen.getByRole('button', { name: 'Online' }).focus();
    await userEvent.keyboard('{Control>}/{/Control}');
    expect(field()).not.toHaveFocus();
    unmount();

    render(SearchFieldFixture);
    expect(field()).not.toHaveAttribute('aria-keyshortcuts');
    screen.getByRole('button', { name: 'Online' }).focus();
    await userEvent.keyboard('/');
    expect(field()).not.toHaveFocus();
  });

  it.each(['dialog', 'alertdialog', 'menu', 'listbox'] as const)(
    'leaves "/" to a layer over the page: %s',
    async layer => {
      render(SearchFieldFixture, { shortcut: true, layer });
      const inLayer = screen.getByRole('button', { name: 'In the layer' });
      inLayer.focus();

      await userEvent.keyboard('/');

      expect(inLayer).toHaveFocus();
      expect(field()).not.toHaveFocus();
    },
  );

  it('does not listen any more for "/" when it leaves the page', () => {
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(SearchFieldFixture, { shortcut: true });
    const listeners = added.mock.calls.filter(([type]) => type === 'keydown');
    expect(listeners).toHaveLength(1);

    unmount();

    expect(removed).toHaveBeenCalledWith('keydown', listeners[0]?.[1]);
  });

  it('shows the key "/" in an empty field with the shortcut, and the clear button in its place', async () => {
    const { container } = render(SearchFieldFixture, { shortcut: true });
    const end = container.querySelector('[data-part="search-field-end"]')!;
    expect(end.querySelector('kbd')).toHaveTextContent('/');

    await userEvent.type(field(), 'web');

    expect(end.querySelector('kbd')).toBeNull();
    expect(end).toContainElement(clearButton());
  });

  it('does not move the control beside it when the text comes and goes', async () => {
    render(SearchFieldFixture, { shortcut: true });
    const neighbor = screen.getByRole('button', { name: 'Online' });

    await expectNoLayoutShift(() => userEvent.type(field(), 'web'), [field(), neighbor]);
    await expectNoLayoutShift(() => userEvent.click(clearButton()!), [field(), neighbor]);
  });

  it('is 32 px high at each width with size sm, and 44 px below md by default', () => {
    const { unmount } = render(SearchField, { label: 'Search the runners' });
    expect(field()).toHaveClass('h-11', 'md:h-8');
    unmount();

    render(SearchField, { label: 'Search the runners', size: 'sm' });
    expect(field()).toHaveClass('h-8');
    expect(field()).not.toHaveClass('h-11');
  });

  it('gives the room of the clear button to the placeholder, but keeps the room of the key "/"', () => {
    const { unmount } = render(SearchField, { label: 'Search the runners', size: 'sm' });
    expect(field()).toHaveClass('pr-9', 'placeholder-shown:pr-3', 'placeholder-shown:text-ellipsis');
    unmount();

    render(SearchField, { label: 'Search the runners', shortcut: true });
    expect(field()).toHaveClass('pr-9', 'placeholder-shown:text-ellipsis');
    expect(field()).not.toHaveClass('placeholder-shown:pr-3');
  });

  it('removes the clear button of the browser, which takes room from the text', () => {
    render(SearchField, { label: 'Search the runners' });
    expect(field()).toHaveClass('[&::-webkit-search-cancel-button]:hidden');
  });

  it('gives the room to the placeholder only when the clear button is gone', async () => {
    // With the motion on: here an `out:` transition never ends, thus the button stays.
    window.matchMedia = vi.fn().mockReturnValue({ matches: false });
    const { unmount } = render(SearchFieldFixture, { value: 'web' });

    await userEvent.click(clearButton()!);

    expect(field()).toHaveValue('');
    expect(clearButton()).toBeInTheDocument();
    expect(field()).toHaveClass('pr-9');
    expect(field()).not.toHaveClass('placeholder-shown:pr-3');
    unmount();

    setReducedMotion();
    render(SearchFieldFixture, { value: 'web' });
    await userEvent.click(clearButton()!);
    await waitFor(() => expect(clearButton()).not.toBeInTheDocument());
    expect(field()).toHaveClass('placeholder-shown:pr-3');
  });

  it('clears on Escape in a dialog, and the dialog stays open until the next Escape', async () => {
    render(SearchFieldFixture, { inDialog: true, value: 'web' });
    await waitFor(() => expect(field()).toBeInTheDocument());
    field().focus();

    await userEvent.keyboard('{Escape}');

    expect(field()).toHaveValue('');
    // A dialog that closes keeps its element while it fades out: read its state.
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(screen.getByRole('dialog')).toHaveAttribute('data-state', 'open');

    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
