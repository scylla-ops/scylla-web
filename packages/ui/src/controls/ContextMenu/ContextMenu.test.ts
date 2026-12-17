import { afterEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { findFloating, focusSettled, render } from '@test/render.ts';
import ContextMenuFixture from './ContextMenu.fixture.svelte';
import { wantsNativeMenu, type ContextMenuGroup } from './context-menu.ts';

const onRun = vi.fn();
const onRerun = vi.fn();
const onDelete = vi.fn();
const onMain = vi.fn();

const GROUPS: ContextMenuGroup[] = [
  {
    items: [
      { label: 'Run', onSelect: onRun },
      { label: 'Rerun', onSelect: onRerun, disabled: true },
      {
        label: 'Run on',
        groups: [{ items: [{ label: 'main', onSelect: onMain, checked: true }] }],
      },
    ],
  },
  { items: [{ label: 'Delete', variant: 'destructive', dialog: true, onSelect: onDelete }] },
  { items: [{ label: 'Copy ID', onSelect: vi.fn(), shortcut: '⌘.' }] },
];

const row = () => screen.getByTestId('row');
const menu = () => screen.queryByRole('menu', { hidden: true });

const openWithPointer = async (groups: readonly ContextMenuGroup[] = GROUPS) => {
  render(ContextMenuFixture, { groups });
  const opened = fireEvent.contextMenu(row(), { clientX: 120, clientY: 60 });
  await focusSettled();
  return opened;
};

afterEach(() => vi.clearAllMocks());

describe('ContextMenu', () => {
  it('opens on a right click on its element, in place of the menu of the browser', async () => {
    const browserMenu = await openWithPointer();

    expect(browserMenu).toBe(false);
    expect(await findFloating('menu')).toHaveAttribute('aria-label', 'deploy-web');
  });

  it('lists the items in order, the destructive ones last after a separator', async () => {
    await openWithPointer();

    const parts = (await findFloating('menu')).querySelectorAll(
      '[role="menuitem"], [role="separator"]',
    );
    const text = (part: Element) =>
      part.getAttribute('role') === 'separator'
        ? '—'
        : part.textContent?.replace(/\s+/g, ' ').trim();
    expect([...parts].map(text)).toEqual([
      'Run',
      'Rerun',
      'Run on',
      '—',
      'Copy ID ⌘.',
      '—',
      'Delete…',
    ]);
  });

  it('runs the action of an item and closes', async () => {
    await openWithPointer();
    const user = userEvent.setup();

    await user.click(await findFloating('menuitem', 'Run'));

    expect(onRun).toHaveBeenCalledOnce();
    await waitFor(() => expect(menu()).toBeNull());
  });

  it('shows a disabled item and does not run it', async () => {
    await openWithPointer();
    const user = userEvent.setup();
    const rerun = await findFloating('menuitem', 'Rerun');

    expect(rerun).toHaveAttribute('aria-disabled', 'true');
    await user.click(rerun);
    expect(onRerun).not.toHaveBeenCalled();
  });

  it('marks its element while it is open', async () => {
    await openWithPointer();

    expect(row()).toHaveAttribute('data-context-menu', 'open');
    await userEvent.setup().keyboard('{Escape}');
    await waitFor(() => expect(row()).not.toHaveAttribute('data-context-menu'));
  });

  it('keeps the menu of the browser in a field', async () => {
    render(ContextMenuFixture, { groups: GROUPS });

    expect(await fireEvent.contextMenu(screen.getByRole('textbox', { name: 'Note' }))).toBe(true);
    expect(menu()).toBeNull();
  });

  it('keeps the menu of the browser when no item is left', async () => {
    expect(await openWithPointer([{ items: [false] }])).toBe(true);
    expect(menu()).toBeNull();
  });

  it('opens with Shift+F10 and gives the focus back on Escape', async () => {
    render(ContextMenuFixture, { groups: GROUPS });
    const user = userEvent.setup();
    const button = screen.getByRole('button', { name: 'deploy-web' });
    button.focus();

    await user.keyboard('{Shift>}{F10}{/Shift}');
    await focusSettled();
    expect(await findFloating('menu')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(menu()).toBeNull());
    await focusSettled();
    expect(button).toHaveFocus();
  });

  it('opens with the Menu key and ignores the event that the browser sends after it', async () => {
    render(ContextMenuFixture, { groups: GROUPS });
    screen.getByRole('button', { name: 'deploy-web' }).focus();

    await fireEvent.keyDown(row(), { key: 'ContextMenu' });
    const echo = await fireEvent.contextMenu(row());

    expect(echo).toBe(false);
    expect(await findFloating('menu')).toBeInTheDocument();
  });

  it('moves between the items with the arrows, Home and End', async () => {
    await openWithPointer();
    const user = userEvent.setup();

    await user.keyboard('{ArrowDown}');
    expect(await findFloating('menuitem', 'Run')).toHaveFocus();
    await user.keyboard('{End}');
    expect(await findFloating('menuitem', 'Delete…')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(await findFloating('menuitem', 'Run')).toHaveFocus();
  });

  it('opens a submenu with ArrowRight and closes it with ArrowLeft', async () => {
    await openWithPointer();
    const user = userEvent.setup();
    (await findFloating('menuitem', 'Run on')).focus();

    await user.keyboard('{ArrowRight}');
    const main = await findFloating('menuitem', 'main');
    expect(main).toHaveAttribute('aria-current', 'true');

    await user.keyboard('{ArrowLeft}');
    await waitFor(() => expect(screen.queryByText('main')).toBeNull());
    expect(await findFloating('menuitem', 'Run on')).toHaveFocus();
  });

  it('closes when the page scrolls or the window changes size', async () => {
    await openWithPointer();
    await fireEvent.scroll(window);
    await waitFor(() => expect(menu()).toBeNull());

    await fireEvent.contextMenu(row(), { clientX: 10, clientY: 10 });
    expect(await findFloating('menu')).toBeInTheDocument();
    await fireEvent(window, new Event('resize'));
    await waitFor(() => expect(menu()).toBeNull());
  });

  it('closes on a right click out of its element', async () => {
    await openWithPointer();

    await fireEvent.contextMenu(screen.getByRole('button', { name: 'Outside' }));

    await waitFor(() => expect(menu()).toBeNull());
  });

  it('moves to the point of a new right click in its element', async () => {
    await openWithPointer();

    await fireEvent.contextMenu(screen.getByRole('button', { name: 'deploy-web' }));

    expect(await findFloating('menu')).toBeInTheDocument();
  });
});

describe('wantsNativeMenu', () => {
  it('is true for a text that the user selected in the element', () => {
    render(ContextMenuFixture, { groups: GROUPS });
    const text = screen.getByRole('button', { name: 'deploy-web' }).firstChild as Text;
    const selection = document.getSelection();
    selection?.setBaseAndExtent(text, 0, text, 6);

    expect(wantsNativeMenu(row(), row(), selection)).toBe(true);
    selection?.removeAllRanges();
    expect(wantsNativeMenu(row(), row(), selection)).toBe(false);
  });
});
