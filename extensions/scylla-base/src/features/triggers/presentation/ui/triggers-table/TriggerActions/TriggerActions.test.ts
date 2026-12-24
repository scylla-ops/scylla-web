import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { expectNoLayoutShift } from '@test/layout.ts';
import { findFloating, findTooltip, render } from '@test/render.ts';
import TriggerActions from './TriggerActions.svelte';

const handlers = () => ({
  triggerId: 'trigger-1',
  name: 'nightly',
  onFire: vi.fn(),
  onEdit: vi.fn(),
  onDelete: vi.fn(),
});

const menuButton = () => screen.getByRole('button', { name: 'Actions for nightly' });

beforeEach(() =>
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  }),
);

afterEach(() => permissionsStore.setState({ permissions: null }));

describe('TriggerActions', () => {
  it('offers no action at all without MANAGE_TRIGGERS', () => {
    permissionsStore.setState({ permissions: { scopes: [] } });
    render(TriggerActions, { ...handlers() });

    // Svelte leaves an anchor comment: check for no control, not an empty node.
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('shows Fire now and the menu of the trigger, with Edit then Delete', async () => {
    render(TriggerActions, { ...handlers() });

    expect(screen.getAllByRole('button')).toEqual([
      screen.getByRole('button', { name: 'Fire nightly now' }),
      menuButton(),
    ]);
    await userEvent.click(menuButton());
    const items = await screen.findAllByRole('menuitem', { hidden: true });
    expect(items.map(item => item.textContent?.trim())).toEqual(['Edit', 'Delete']);
    expect(items[1]).toHaveAttribute('data-variant', 'destructive');
    expect(items[1].previousElementSibling).toHaveAttribute('role', 'separator');
  });

  it('names the item in the main action: the tooltip stays short', async () => {
    render(TriggerActions, handlers());

    await userEvent.hover(screen.getByRole('button', { name: 'Fire nightly now' }));

    expect(await findTooltip()).toHaveTextContent(/^Fire now$/);
  });

  it.each([
    ['Edit', 'onEdit'],
    ['Delete', 'onDelete'],
  ] as const)('runs only its own action from the item %s', async (item, handler) => {
    const props = handlers();
    render(TriggerActions, props);

    await userEvent.click(menuButton());
    await userEvent.click(await findFloating('menuitem', item));

    const called = (['onFire', 'onEdit', 'onDelete'] as const).filter(
      key => props[key].mock.calls.length > 0,
    );
    expect(called).toEqual([handler]);
  });

  it('keeps the two buttons in their place while the trigger fires', async () => {
    const props = handlers();
    const { rerender } = render(TriggerActions, props);
    const fire = screen.getByRole('button', { name: 'Fire nightly now' });

    await expectNoLayoutShift(
      () => rerender({ ...props, isFiring: true }),
      [fire, menuButton()],
    );

    expect(fire).toBeDisabled();
    expect(fire).toHaveAttribute('aria-busy', 'true');
  });

  it('keeps the place of the actions of a file trigger, which has none', () => {
    const { container } = render(TriggerActions, { ...handlers(), fromFile: true });

    expect(screen.queryAllByRole('button')).toHaveLength(0);
    // 68 px, the width of `RowActions`: the switch before it has the same place in each card.
    expect(container.querySelector('[data-part="trigger-no-actions"]')).toHaveClass('w-17', 'h-8');
  });
});
