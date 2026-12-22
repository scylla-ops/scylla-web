import { describe, it, expect, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { expectNoLayoutShift } from '@test/layout.ts';
import { findFloating, render } from '@test/render.ts';
import RowActions from './RowActions.fixture.svelte';

const menuButton = () => screen.getByRole('button', { name: 'Actions for Build' });

describe('RowActions', () => {
  it('names the menu after the row, and puts the main action before it', () => {
    const { container } = render(RowActions);

    const root = container.querySelector('[data-slot="row-actions"]');
    expect([...(root?.querySelectorAll('button') ?? [])]).toEqual([
      screen.getByRole('button', { name: 'Run' }),
      menuButton(),
    ]);
    expect(menuButton()).toHaveAttribute('data-part', 'row-actions-menu');
  });

  it('gives the menu button the shape of an IconButton: 32 px and round', () => {
    render(RowActions);

    expect(menuButton()).toHaveClass('size-8', 'rounded-full');
  });

  it('keeps an empty box in the place of the button when the row has no item', () => {
    const { container } = render(RowActions, { menu: false });

    expect(screen.getAllByRole('button')).toEqual([screen.getByRole('button', { name: 'Run' })]);
    const last = container.querySelector('[data-slot="row-actions"]')?.lastElementChild;
    expect(last).toHaveAttribute('aria-hidden', 'true');
    expect(last).toHaveClass('size-8', 'shrink-0');
  });

  it('opens its menu without a click on the row, and runs the item that the user picks', async () => {
    const onRow = vi.fn();
    const onEdit = vi.fn();
    render(RowActions, { onRow, onEdit });

    await userEvent.click(menuButton());
    await userEvent.click(await findFloating('menuitem', 'Edit'));

    expect(onEdit).toHaveBeenCalledOnce();
    expect(onRow).not.toHaveBeenCalled();
  });

  it('opens with the keyboard, and Escape gives the focus back to the button', async () => {
    const user = userEvent.setup();
    render(RowActions);
    menuButton().focus();

    await user.keyboard('{Enter}');
    expect(await findFloating('menuitem', 'Edit')).toBeInTheDocument();
    await user.keyboard('{Escape}');

    await waitFor(() => expect(menuButton()).toHaveFocus());
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps the two buttons in their place while the main action is busy', async () => {
    const { rerender } = render(RowActions);
    const run = screen.getByRole('button', { name: 'Run' });

    await expectNoLayoutShift(() => rerender({ busy: true }), [run, menuButton()]);

    expect(run).toHaveAttribute('aria-busy', 'true');
  });
});
