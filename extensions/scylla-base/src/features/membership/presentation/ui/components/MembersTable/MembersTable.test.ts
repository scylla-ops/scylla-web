import { beforeEach, describe, it, expect, vi } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import type { MemberRoleEntity } from '@base/features/access';
import { sizeListSkeletons, skeletonCardHeights } from '@test/layout.ts';
import { findFloating, openContextMenu, render } from '@test/render.ts';
import { buildMemberRows } from '../../../presenters/member-rows.presenter.ts';
import MembersTable from './MembersTable.svelte';

const workspaceRole = (roleKey: string, roleName: string): MemberRoleEntity => ({
  scopeKind: 'workspace',
  scopeId: 'w',
  scopeName: 'acme',
  role: roleKey,
  roleKey,
  roleName,
});

const projectRole = (roleKey: string, roleName: string): MemberRoleEntity => ({
  scopeKind: 'project',
  scopeId: 'p',
  scopeName: 'fdfs',
  role: roleKey,
  roleKey,
  roleName,
});

const projectRolesCell = (...roles: MemberRoleEntity[]) => {
  const rows = buildMemberRows([
    { actorId: 'a', actorKind: 'user', displayName: 'Lina', handle: 'lina', runner: false, roles },
  ]);
  render(MembersTable, {
    rows,
    isLoading: false,
    userFor: () => undefined,
    canManage: false,
    onOpen: vi.fn(),
    onChangeRoles: vi.fn(),
    onRemove: vi.fn(),
  });
  return screen.getAllByRole('cell')[2];
};

const pills = (cell: HTMLElement) =>
  within(cell)
    .queryAllByText(/·/)
    .map(pill => pill.textContent?.trim());

const admin = workspaceRole('workspace-admin', 'Workspace admin');
const appCreator = workspaceRole('app-creator', 'App creator');

describe('MembersTable, the Project roles column', () => {
  it('puts the pill of all projects before the project roles', () => {
    const cell = projectRolesCell(
      workspaceRole('owner', 'Owner'),
      projectRole('a-custom-role', 'test'),
      projectRole('project-admin', 'Project admin'),
    );

    expect(pills(cell)).toEqual([
      'All projects · Project admin',
      'fdfs · test',
      'fdfs · Project admin',
    ]);
  });

  it('shows only the pill of all projects for an admin with no project role', () => {
    const cell = projectRolesCell(admin);

    expect(pills(cell)).toEqual(['All projects · Project admin']);
    expect(within(cell).queryByText('No project role')).not.toBeInTheDocument();
  });

  it.each([
    ['workspace-member', 'Workspace member', 'All projects · Project editor'],
    ['workspace-viewer', 'Workspace viewer', 'All projects · Project viewer'],
    ['agent', 'Runner', 'All projects · Project runner'],
  ])('tells the access of %s on all projects', (roleKey, roleName, pill) => {
    expect(pills(projectRolesCell(workspaceRole(roleKey, roleName)))).toEqual([pill]);
  });

  it('gives the pill the fill of a workspace role, and not the outline of a project role', () => {
    const cell = projectRolesCell(admin, projectRole('project-admin', 'Project admin'));
    const lookOf = (label: HTMLElement) => label.closest('[data-slot="badge"]')!.className;
    const look = lookOf(within(cell).getByText('All projects · Project admin'));

    expect(look).toBe(lookOf(screen.getByText('Workspace admin')));
    expect(look).not.toBe(lookOf(within(cell).getByText('fdfs · Project admin')));
  });

  it('shows only the project roles when the workspace role gives no project access', () => {
    const cell = projectRolesCell(appCreator, projectRole('project-editor', 'Project editor'));

    expect(pills(cell)).toEqual(['fdfs · Project editor']);
    expect(within(cell).queryByText('No project role')).not.toBeInTheDocument();
  });

  it.each([
    ['App creator', appCreator],
    ['a custom workspace role', workspaceRole('a-custom-role', 'Deployers')],
  ])('says that there is no project role for %s', (_name, role) => {
    const cell = projectRolesCell(role);

    expect(pills(cell)).toEqual([]);
    expect(within(cell).getByText('No project role')).toBeInTheDocument();
  });
});

describe('MembersTable, a row', () => {
  it('has the height of a list row, and its member button adds no line box', () => {
    const row = projectRolesCell(admin).closest('tr') as HTMLElement;

    expect(row).toHaveClass('h-14');
    // An inline button sits on the text baseline of the cell: the row is then 1 px too high.
    expect(within(row).getAllByRole('button', { name: /Lina/ })[0]).toHaveClass('block');
  });

  it('keeps the button of a long name inside the frame, with the whole name in the tooltip', () => {
    const name = 'Maximiliano Fernandez de la Reguera Ortega y Gasset';
    render(MembersTable, {
      rows: buildMemberRows([
        {
          actorId: 'a',
          actorKind: 'user',
          displayName: name,
          handle: 'max',
          runner: false,
          roles: [admin],
        },
      ]),
      isLoading: false,
      userFor: () => undefined,
      canManage: false,
      onOpen: vi.fn(),
      onChangeRoles: vi.fn(),
      onRemove: vi.fn(),
    });

    // Else the column takes the width of the name, and the actions go out of the frame.
    const button = screen.getAllByRole('button', { name: new RegExp(name) })[0];
    expect(button).toHaveClass('max-w-full');
    expect(button.closest('td')).toHaveClass('max-w-0', 'min-w-44');
    // The width of the frame, not of the window, narrows and hides the columns.
    expect(button.closest('[data-slot="table-frame"]')).toHaveClass('@container');
    expect(within(button).getByText(name)).toHaveAttribute('data-hint', name);
  });
});

describe('MembersTable, a narrow frame', () => {
  it('leaves out the date, and gives its room to the roles', () => {
    projectRolesCell(admin);

    const hidden = (cells: HTMLElement[]) =>
      cells.map(cell => cell.classList.contains('@max-3xl:hidden'));
    expect(hidden(screen.getAllByRole('columnheader'))).toEqual([false, false, false, true, false]);
    expect(hidden(screen.getAllByRole('cell'))).toEqual([false, false, false, true, false]);
  });
});

describe('MembersTable, the actions of a row', () => {
  const openMenu = async (canManage: boolean) => {
    const rows = buildMemberRows([
      {
        actorId: 'a',
        actorKind: 'user',
        displayName: 'Lina',
        handle: 'lina',
        runner: false,
        roles: [admin],
      },
    ]);
    const onRemove = vi.fn();
    render(MembersTable, {
      rows,
      isLoading: false,
      // The first column shows the name of the profile: the menu has the same one.
      userFor: () => ({ id: 'a', username: 'lina', displayName: 'Lina Roux' }),
      canManage,
      onOpen: vi.fn(),
      onChangeRoles: vi.fn(),
      onRemove,
    });
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Lina Roux' }));
    await findFloating('menuitem', 'See the access');
    return { items: screen.getAllByRole('menuitem', { hidden: true }), onRemove, row: rows[0] };
  };

  it('is a menu, with an icon for each item and the destructive item at the end', async () => {
    const { items, onRemove, row } = await openMenu(true);

    expect(items.map(item => item.textContent?.trim())).toEqual([
      'See the access',
      'Change roles',
      'Remove from the workspace',
    ]);
    items.forEach(item => expect(item.querySelector('svg')).toBeInTheDocument());
    expect(items.map(item => item.getAttribute('data-variant'))).toEqual([
      'default',
      'default',
      'destructive',
    ]);
    expect(onRemove).not.toHaveBeenCalled();
    await userEvent.click(items[2]);
    expect(onRemove).toHaveBeenCalledWith(row);
  });

  it('gives only the access to a reader', async () => {
    const { items } = await openMenu(false);

    expect(items.map(item => item.textContent?.trim())).toEqual(['See the access']);
  });

  it('names the column for the screen readers only', async () => {
    await openMenu(true);

    const header = screen.getByRole('columnheader', { name: 'Actions', hidden: true });
    expect(within(header).getByText('Actions')).toHaveClass('sr-only');
  });
});

describe('MembersTable, the context menu of a row', () => {
  const openMenu = async (canManage: boolean) => {
    const rows = buildMemberRows([
      {
        actorId: 'a',
        actorKind: 'user',
        displayName: 'Lina',
        handle: 'lina',
        runner: false,
        roles: [admin],
      },
    ]);
    const handlers = { onOpen: vi.fn(), onChangeRoles: vi.fn(), onRemove: vi.fn() };
    render(MembersTable, {
      rows,
      isLoading: false,
      userFor: () => undefined,
      canManage,
      ...handlers,
    });
    return { items: await openContextMenu(screen.getAllByRole('row')[1]), handlers, row: rows[0] };
  };

  it('holds the actions of the member, the removal last', async () => {
    const { items, handlers, row } = await openMenu(true);

    expect(items).toEqual(['See the access', 'Change roles', 'Remove from the workspace']);
    await userEvent.click(await findFloating('menuitem', 'Change roles'));
    expect(handlers.onChangeRoles).toHaveBeenCalledWith(row);
    expect(handlers.onRemove).not.toHaveBeenCalled();
  });

  it('holds only the access for a reader', async () => {
    expect((await openMenu(false)).items).toEqual(['See the access']);
  });
});

describe('MembersTable, while the members load', () => {
  it('shows the frame and the rows of the table at their height', () => {
    render(MembersTable, {
      rows: [],
      isLoading: true,
      userFor: () => undefined,
      canManage: false,
      onOpen: vi.fn(),
      onChangeRoles: vi.fn(),
      onRemove: vi.fn(),
    });

    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    expect(skeleton).toHaveAttribute('data-variant', 'table');
    const rows = skeleton.querySelectorAll<HTMLElement>('[data-part="list-skeleton-row"]');
    expect(rows).toHaveLength(4);
    expect(rows[0]?.style.height).toBe('56px');
  });
});

describe('MembersTable on a phone', () => {
  beforeEach(() => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('max-width'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });

  const renderCards = (props: Record<string, unknown> = {}) =>
    render(MembersTable, {
      rows: buildMemberRows([
        {
          actorId: 'a',
          actorKind: 'user',
          displayName: 'Lina',
          handle: 'lina',
          runner: false,
          roles: [admin, projectRole('a-custom-role', 'test')],
        },
      ]),
      isLoading: false,
      userFor: () => undefined,
      selfId: 'a',
      canManage: true,
      onOpen: vi.fn(),
      onChangeRoles: vi.fn(),
      onRemove: vi.fn(),
      ...props,
    });

  it('shows each member as a card: the person and the menu, then the roles', async () => {
    const onChangeRoles = vi.fn();
    renderCards({ onChangeRoles });

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    const card = within(screen.getByRole('article'));
    expect(card.getByText('Lina')).toBeInTheDocument();
    expect(card.getByText('You')).toBeInTheDocument();
    for (const role of ['Workspace admin', 'All projects · Project admin', 'fdfs · test']) {
      expect(card.getByText(role)).toHaveClass('truncate');
    }

    await userEvent.click(card.getByRole('button', { name: 'Actions for Lina' }));
    await userEvent.click(await findFloating('menuitem', 'Change roles'));
    expect(onChangeRoles).toHaveBeenCalledOnce();
  });

  it('opens the menu of a right click on the whole card', async () => {
    renderCards();

    await openContextMenu(screen.getByRole('article'));

    expect(await findFloating('menuitem', 'Remove from the workspace')).toBeInTheDocument();
  });

  it('loads with cards of the height of a real one', () => {
    sizeListSkeletons(343);
    renderCards({ rows: [], isLoading: true });

    expect(new Set(skeletonCardHeights())).toEqual(new Set(['96px']));
  });
});
