import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { findFloating, render } from '@test/render.ts';
import type { UserEntity } from '@base/features/user/domain/entities/user.entity.ts';
import UserTable from './UserTable.svelte';

const user: UserEntity = {
  id: 'user-1',
  username: 'ada',
  displayName: 'Ada Lovelace',
  isActive: true,
  updatedAt: '2026-01-01T00:00:00.000Z',
  workspaces: ['Acme', 'Beta'],
  workspaceDetails: [
    {
      id: 'ws-1',
      name: 'Acme',
      icon: { kind: 'glyph', name: 'rocket', color: 'chart-3' },
      owner: true,
    },
    { id: 'ws-2', name: 'Beta', owner: false, ownerName: 'Grace Hopper' },
  ],
};

const renderTable = (data: UserEntity[], can = false) => {
  const handlers = { onChangeRoles: vi.fn(), onDelete: vi.fn(), onView: vi.fn() };
  render(UserTable, { data, canChangeRoles: can, canDelete: () => can, ...handlers });
  return handlers;
};

const openMenu = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Actions for Ada Lovelace' }));
  return screen.findAllByRole('menuitem', { hidden: true });
};

describe('UserTable', () => {
  it('shows each workspace with its icon, and the owner of the ones that the user does not own', () => {
    renderTable([user]);

    const rows = document.querySelectorAll('[data-part="user-workspace"]');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Acme');
    expect(rows[0]).toHaveTextContent('Owner');
    expect(rows[0]?.querySelector('[data-slot="workspace-icon"]')).toBeInTheDocument();
    expect(rows[1]).toHaveTextContent('Beta');
    // A long name ends with an ellipsis: its title holds it whole.
    expect(screen.getByText('Beta')).toHaveAttribute('data-hint', 'Beta');
    expect(rows[1]).toHaveTextContent('Owner: Grace Hopper');
    expect(rows[1]?.querySelector('[data-slot="workspace-icon"]')).toBeInTheDocument();
  });

  it('keeps the names of an older server, with no detail', () => {
    renderTable([{ ...user, workspaceDetails: [] }]);

    expect(screen.getByText('Acme, Beta')).toHaveAttribute('data-hint', 'Acme, Beta');
  });

  it('puts the actions in one menu, named after the user: an icon and a label for each one', async () => {
    renderTable([user], true);

    const items = await openMenu();
    expect(items.map(item => item.textContent?.trim())).toEqual([
      'Change instance roles',
      'Open',
      'Delete user',
    ]);
    expect(items.every(item => item.querySelector('svg'))).toBe(true);
    expect(items[2]).toHaveAttribute('data-variant', 'destructive');
    expect(items[2].previousElementSibling).toHaveAttribute('role', 'separator');
    // 240 px: « Changer les rôles d'instance » is on one line.
    expect(items[0].closest('[data-slot="dropdown-menu-content"]')).toHaveClass('w-60');
  });

  it('offers only Open to an administrator who may not change the user', async () => {
    const { onView } = renderTable([user]);

    expect((await openMenu()).map(item => item.textContent?.trim())).toEqual(['Open']);
    await userEvent.click(await findFloating('menuitem', 'Open'));
    expect(onView).toHaveBeenCalledWith(user);
  });

  it('names the column of the actions for the screen readers', () => {
    renderTable([user]);

    expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument();
  });
});
