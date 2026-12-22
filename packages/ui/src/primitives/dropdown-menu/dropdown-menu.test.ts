import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { findFloating, render } from '@test/render.ts';
import DropdownMenuFixture from './dropdown-menu.fixture.svelte';

const openMenu = async () => {
  const user = userEvent.setup();
  render(DropdownMenuFixture);
  await user.click(screen.getByRole('button', { name: 'Account' }));
  return user;
};

describe('DropdownMenu', () => {
  it('opens a submenu when the pointer is on its item', async () => {
    const user = await openMenu();

    await user.hover(await findFloating('menuitem', 'Documents'));

    expect(await findFloating('menuitem', 'Privacy policy')).toBeInTheDocument();
  });

  // The menu is a `relative` scroller: it clips all that goes out of it, and a submenu is beside it.
  it('puts a submenu outside its menu', async () => {
    const user = await openMenu();

    await user.hover(await findFloating('menuitem', 'Documents'));

    const item = await findFloating('menuitem', 'Privacy policy');
    expect(item.closest('[data-slot="dropdown-menu-sub-content"]')).not.toBeNull();
    expect(item.closest('[data-slot="dropdown-menu-content"]')).toBeNull();
  });

  it('keeps 20 px under the menu for its shadow, and 8 px on the other sides', async () => {
    await openMenu();

    const menu = (await findFloating('menuitem', 'Profile')).closest('[data-slot="dropdown-menu-content"]');
    const room = (axis: string) =>
      menu?.parentElement?.style.getPropertyValue(`--bits-floating-available-${axis}`);
    // jsdom gives a window of 0 px: the room for the menu is what the edges take, below zero.
    await vi.waitFor(() => expect([room('width'), room('height')]).toEqual(['-16px', '-28px']));
  });
});
