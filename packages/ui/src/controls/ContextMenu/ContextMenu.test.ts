import { afterEach, describe, it, expect, onTestFinished, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import FolderIcon from '@lucide/svelte/icons/folder';
import { findFloating, focusSettled, render } from '@test/render.ts';
import ContextMenuFixture from './ContextMenu.fixture.svelte';
import { CLICK_WAIT_MS, hasSelectedText, type ContextMenuGroup } from './context-menu.ts';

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
  { items: [{ label: 'Delete', variant: 'destructive', onSelect: onDelete }] },
  { items: [{ label: 'Copy ID', onSelect: vi.fn(), shortcut: '⌘.' }] },
];

const row = () => screen.getByTestId('row');
const outside = () => screen.getByRole('button', { name: 'Outside' });
const menu = () => screen.queryByRole('menu', { hidden: true });

const onOutside = vi.fn();

const openWithPointer = async (groups: readonly ContextMenuGroup[] = GROUPS) => {
  render(ContextMenuFixture, { groups, onOutside });
  const opened = fireEvent.contextMenu(row(), { clientX: 120, clientY: 60 });
  await focusSettled();
  return opened;
};

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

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
      'Delete',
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

  // As the kebab menu of the row, which goes to the control after its button, or before it.
  it.each([
    ['after', '{Tab}', 'Note'],
    ['before', '{Shift>}{Tab}{/Shift}', 'Before'],
  ])('closes on Tab and goes to the control %s the one that had the focus', async (_, keys, name) => {
    render(ContextMenuFixture, { groups: GROUPS });
    const user = userEvent.setup();
    screen.getByRole('button', { name: 'deploy-web' }).focus();
    await user.keyboard('{Shift>}{F10}{/Shift}');
    await focusSettled();

    await user.keyboard(keys);

    await waitFor(() => expect(menu()).toBeNull());
    expect(document.activeElement).toHaveAccessibleName(name);
  });

  it.each([
    ['the first control of its element', '{Tab}', 'deploy-web'],
    ['the control before its element', '{Shift>}{Tab}{/Shift}', 'Before'],
  ])('goes to %s on Tab after a right click', async (_, keys, name) => {
    await openWithPointer();

    await userEvent.setup().keyboard(keys);

    await waitFor(() => expect(menu()).toBeNull());
    expect(document.activeElement).toHaveAccessibleName(name);
    expect(row()).not.toHaveAttribute('tabindex');
  });

  it('moves between the items with the arrows, Home and End', async () => {
    await openWithPointer();
    const user = userEvent.setup();

    await user.keyboard('{ArrowDown}');
    expect(await findFloating('menuitem', 'Run')).toHaveFocus();
    await user.keyboard('{End}');
    expect(await findFloating('menuitem', 'Delete')).toHaveFocus();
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

    await fireEvent.contextMenu(outside());

    await waitFor(() => expect(menu()).toBeNull());
  });

  it('moves to the point of a new right click in its element', async () => {
    // jsdom has a page of 0 px, which leaves no room for a menu.
    const page = document.documentElement;
    const width = vi.spyOn(page, 'clientWidth', 'get').mockReturnValue(1024);
    const height = vi.spyOn(page, 'clientHeight', 'get').mockReturnValue(768);
    onTestFinished(() => [width, height].forEach(spy => spy.mockRestore()));
    await openWithPointer();
    const place = () => menu()?.parentElement?.style.transform;
    await waitFor(() => expect(place()).toBe('translate(120px, 62px)'));

    await fireEvent.contextMenu(screen.getByRole('button', { name: 'deploy-web' }), {
      clientX: 200,
      clientY: 90,
    });

    await waitFor(() => expect(place()).toBe('translate(200px, 92px)'));
  });

  it('opens the menu of another row at once on a right click there', async () => {
    await openWithPointer();

    await fireEvent.contextMenu(screen.getByTestId('other'), { clientX: 10, clientY: 90 });

    await waitFor(() => expect(menu()).toHaveAttribute('aria-label', 'e2e'));
  });

  it('draws the icon in its color', async () => {
    await openWithPointer([
      { items: [{ label: 'Deploys', icon: FolderIcon, iconColor: 'chart-3', onSelect: vi.fn() }] },
    ]);

    const item = await findFloating('menuitem', 'Deploys');
    expect(item.querySelector('[data-slot="color-glyph"] svg')).toHaveAttribute(
      'stroke',
      'var(--chart-3)',
    );
  });
});

describe('a press of the main button outside the open menu', () => {
  it.each(['[MouseLeft]', '[TouchA]'])('only closes the menu (%s)', async keys => {
    await openWithPointer();
    const user = userEvent.setup();

    await user.pointer({ keys, target: outside() });

    await waitFor(() => expect(menu()).toBeNull());
    expect(onOutside).not.toHaveBeenCalled();

    await user.pointer({ keys, target: outside() });
    expect(onOutside.mock.calls.map(([event]) => event.type)).toEqual([
      'pointerdown',
      'mousedown',
      'click',
    ]);
  });

  it('gives no focus to the field under it', async () => {
    await openWithPointer();

    await userEvent.setup().click(screen.getByRole('textbox', { name: 'Note' }));

    await waitFor(() => expect(menu()).toBeNull());
    expect(screen.getByRole('textbox', { name: 'Note' })).not.toHaveFocus();
  });

  it('takes no later click when the press gives none', async () => {
    await openWithPointer();
    vi.useFakeTimers();
    await fireEvent.pointerDown(outside(), { button: 0 });
    await fireEvent.pointerUp(outside(), { button: 0 });

    await vi.advanceTimersByTimeAsync(CLICK_WAIT_MS);
    await fireEvent.click(outside());

    expect(onOutside).toHaveBeenCalledOnce();
  });
});

describe('the listeners of the open menu', () => {
  /** The number of the listeners that stay on the window, for the types that the menu listens to. */
  const watchWindow = () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const types = ['pointerdown', 'mousedown', 'click', 'pointerup', 'scroll', 'resize', 'popstate'];
    const removed = (type: string, listener: unknown) =>
      remove.mock.calls.some(call => call[0] === type && call[1] === listener);
    return {
      left: () =>
        add.mock.calls.filter(([type, listener]) => types.includes(type) && !removed(type, listener))
          .length,
      restore: () => [add, remove].forEach(spy => spy.mockRestore()),
    };
  };

  it('leave with the menu, and with its component while the menu is open', async () => {
    const watch = watchWindow();
    const { unmount } = render(ContextMenuFixture, { groups: GROUPS });
    const before = watch.left();
    const open = async () => {
      await fireEvent.contextMenu(row(), { clientX: 120, clientY: 60 });
      await findFloating('menu');
      expect(watch.left()).toBeGreaterThan(before);
    };

    await open();
    await userEvent.setup().click(outside());
    await waitFor(() => expect(menu()).toBeNull());
    expect(watch.left()).toBe(before);

    await open();
    unmount();
    expect(watch.left()).toBe(before);
    watch.restore();
  });
});

describe('a release on an item that had no press', () => {
  it.each([
    ['the right button', { button: 2 }],
    ['Ctrl + click', { button: 0, ctrlKey: true }],
  ])('does not run the item for %s', async (_, init) => {
    await openWithPointer();

    await fireEvent.pointerUp(await findFloating('menuitem', 'Run'), init);

    expect(onRun).not.toHaveBeenCalled();
    expect(menu()).not.toBeNull();
  });

  it('runs the item for the main button', async () => {
    await openWithPointer();

    await fireEvent.pointerUp(await findFloating('menuitem', 'Run'), { button: 0 });

    expect(onRun).toHaveBeenCalledOnce();
  });
});

describe('the menu of the browser', () => {
  const selectName = () => {
    const text = screen.getByRole('button', { name: 'deploy-web' }).firstChild as Text;
    document.getSelection()?.setBaseAndExtent(text, 0, text, 6);
  };
  const rightClick = async (element: Element, onPress = () => {}) => {
    await fireEvent.pointerDown(element, { button: 2 });
    onPress();
    return fireEvent.contextMenu(element);
  };

  afterEach(() => document.getSelection()?.removeAllRanges());

  it('stays on a real link, and the keyboard opens the menu from the link', async () => {
    render(ContextMenuFixture, { groups: GROUPS });
    const link = screen.getByRole('link', { name: 'Jobs' });

    expect(await rightClick(link)).toBe(true);
    expect(menu()).toBeNull();

    link.focus();
    await userEvent.setup().keyboard('{Shift>}{F10}{/Shift}');
    expect(await findFloating('menu')).toBeInTheDocument();
  });

  it('stays on a text that the user selected before the click', async () => {
    render(ContextMenuFixture, { groups: GROUPS });
    selectName();

    expect(await rightClick(row())).toBe(true);
    expect(menu()).toBeNull();
  });

  // Safari and Chrome on macOS select the word under the pointer before they send `contextmenu`.
  it('does not stay on a word that the click itself selected', async () => {
    render(ContextMenuFixture, { groups: GROUPS });

    expect(await rightClick(row(), selectName)).toBe(false);
    expect(await findFloating('menu')).toBeInTheDocument();
  });

  it('drops this word, thus the next right click opens the menu too', async () => {
    render(ContextMenuFixture, { groups: GROUPS });
    // jsdom also loses the selection when the menu takes the focus: a browser keeps it.
    const drop = vi.spyOn(document.getSelection()!, 'removeAllRanges');
    await rightClick(row(), selectName);

    expect(drop).toHaveBeenCalledOnce();
    drop.mockRestore();
    await findFloating('menu');
    expect(await rightClick(row())).toBe(false);
    expect(await findFloating('menu')).toBeInTheDocument();
  });
});

describe('hasSelectedText', () => {
  it('is true for a text that the user selected in the element', () => {
    render(ContextMenuFixture, { groups: GROUPS });
    const text = screen.getByRole('button', { name: 'deploy-web' }).firstChild as Text;
    const selection = document.getSelection();
    selection?.setBaseAndExtent(text, 0, text, 6);

    expect(hasSelectedText(row(), selection)).toBe(true);
    expect(hasSelectedText(outside(), selection)).toBe(false);
    selection?.removeAllRanges();
    expect(hasSelectedText(row(), selection)).toBe(false);
  });
});
