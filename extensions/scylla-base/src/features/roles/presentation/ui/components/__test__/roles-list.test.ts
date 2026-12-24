import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { getQueryClient } from '@scylla/core-sdk';
import { PermissionScope, permissionsStore } from '@platform/authz';
import type { RoleEntity } from '../../../../domain/entities/role.entity.ts';
import { sizeBoxes } from '@test/layout.ts';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import RolesList from '../RolesList.svelte';

const owner: RoleEntity = {
  key: 'owner',
  name: 'Workspace owner',
  description: '',
  level: 'workspace',
  holder: 'people',
  grantName: 'owner',
  builtin: true,
  fullControl: true,
  permissions: [],
  holderCount: 0,
};

let cache: ReturnType<typeof withQueryClient>;
let restoreRegistry: () => void;
let repository: Record<string, ReturnType<typeof vi.fn>>;

beforeEach(() => {
  cache = withQueryClient();
  repository = {
    list: vi.fn().mockResolvedValue([owner]),
    catalog: vi.fn().mockResolvedValue([]),
    holders: vi.fn().mockResolvedValue({ total: 0, holders: [] }),
  };
  restoreRegistry = withRegistry({ roles: { roleRepository: repository } });
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
});

afterEach(() => {
  cache.restore();
  restoreRegistry();
  permissionsStore.setState({ permissions: null });
});

describe('RolesList', () => {
  it('fits the table in the column of the administration: the header sets the widths, and Permissions takes the rest', async () => {
    render(RolesList);

    const role = await screen.findByRole('columnheader', { name: 'Role' });
    expect(role.closest('table')).toHaveClass('table-fixed');
    expect(role).toHaveClass('w-[37%]');
    expect(screen.getByRole('columnheader', { name: 'Permissions' }).className).not.toMatch(
      /\bw-/,
    );
  });

  it('shows each role as a card in a box under 800 px, with its whole name and no table', async () => {
    sizeBoxes(799);
    render(RolesList);

    const card = (await screen.findByText('Workspace owner')).closest('article');
    expect(card).toBeInTheDocument();
    expect(screen.getByText('Workspace owner')).not.toHaveClass('truncate');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('sorts the cards by name with a button that tells the order, and keeps the sort of the table', async () => {
    const other = { ...owner, key: 'admin', name: 'Workspace admin' };
    repository.list.mockResolvedValue([owner, other]);
    sizeBoxes(799);
    render(RolesList);
    const names = () => screen.getAllByRole('article').map(card => within(card).getAllByRole('button')[0].textContent?.trim());
    const button = screen.getByRole('button', { name: 'Sort by name (not sorted)' });
    await screen.findByText('Workspace owner');

    await userEvent.click(button);
    expect(names()).toEqual(['Workspace admin', 'Workspace owner']);
    expect(button).toHaveAccessibleName('Sort by name (A to Z)');

    await userEvent.click(button);
    expect(names()).toEqual(['Workspace owner', 'Workspace admin']);
    expect(button).toHaveAccessibleName('Sort by name (Z to A)');

    await userEvent.click(button);
    expect(button).toHaveAccessibleName('Sort by name (not sorted)');
  });

  it('gives the chips of a card its whole width, and shows the whole description', async () => {
    sizeBoxes(799);
    repository.list.mockResolvedValue([{ ...owner, fullControl: false, permissions: ['project.edit'] }]);
    repository.catalog.mockResolvedValue([
      { id: 'project', level: 'project', permissions: ['view', 'edit'].map(action => ({ id: `project.${action}`, action, implies: [] })) },
    ]);
    render(RolesList);

    const card = (await screen.findByText('Workspace owner')).closest('article')!;
    // The chips measure their box: a box as wide as its chips never takes a chip back.
    for (let box = card.querySelector('[data-measure]')!.parentElement!; box !== card; box = box.parentElement!) {
      expect(box.className).not.toMatch(/\bw-fit\b/);
    }
    expect(within(card).getByText(/its owners/)).not.toHaveClass('truncate');
  });

  it('shows the toolbar and the rows of the table at their height while the roles load', () => {
    repository.list.mockReturnValue(new Promise(() => {}));
    render(RolesList);

    const search = screen.getByRole('searchbox', { name: 'Search roles' });
    const filter = screen.getByRole('group', { name: 'Filter the roles' });
    // The search field is the first control of the toolbar, and "/" reaches it from the page.
    expect(search.compareDocumentPosition(filter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(search).toHaveAttribute('aria-keyshortcuts', '/');
    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    // The header, the label of a group, then the roles, at the heights of the real rows.
    const header = skeleton.querySelector<HTMLElement>('[data-part="roles-skeleton-header"]');
    expect(header?.style.height).toBe('32px');
    const group = skeleton.querySelector<HTMLElement>('[data-part="roles-skeleton-group"]');
    expect(group?.style.height).toBe('36px');
    const rows = skeleton.querySelectorAll<HTMLElement>('[data-part="roles-skeleton-row"]');
    expect([...rows].map(row => row.style.height)).toEqual(Array(5).fill('56px'));
  });

  it('fades the table in with its frame only: the header row has no motion of its own', async () => {
    let answer!: (value: unknown) => void;
    repository.list.mockReturnValue(new Promise(resolve => (answer = resolve)));
    render(RolesList);
    vi.mocked(Element.prototype.animate).mockClear();

    answer([owner]);
    const header = await screen.findByRole('columnheader', { name: 'Permissions' });

    await waitFor(() => {
      const animated = vi.mocked(Element.prototype.animate).mock.contexts as Element[];
      expect(animated.filter(element => element.contains(header))).toHaveLength(1);
    });
  });

  it('keeps the roles when a refresh of the roles or of the catalog fails', async () => {
    render(RolesList);
    await screen.findByText('Workspace owner');
    repository.list.mockRejectedValue(new ScyllaError('down', { code: 'INTERNAL' }));
    repository.catalog.mockRejectedValue(new ScyllaError('down', { code: 'INTERNAL' }));

    await getQueryClient().refetchQueries();

    expect(repository.list).toHaveBeenCalledTimes(2);
    expect(repository.catalog).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Workspace owner')).toBeInTheDocument();
  });

  it('writes the level and the description on one line, with the whole text in a tooltip', async () => {
    const text = 'Workspace · Full control of one workspace, also its deletion and its owners.';
    render(RolesList);
    // The toolbar shows before the rows: its filter "Workspace" is not the level of a row.
    const name = await screen.findByText('Workspace owner');
    expect(name.closest('tr')).toHaveClass('h-14');

    const line = screen.getAllByText('Workspace').find(one => one.closest('td'))!.parentElement!;
    expect(line).toHaveClass('truncate');
    expect(line).toHaveTextContent(text);
    expect(line).toHaveAttribute('data-hint', text);
  });

  it('names its last column for the screen readers: no header cell is empty', async () => {
    render(RolesList);

    const header = await screen.findByRole('columnheader', { name: 'Actions' });
    expect(within(header).getByText('Actions')).toHaveClass('sr-only');
    expect(screen.getAllByRole('columnheader').at(-1)).toBe(header);
  });

  it('cuts a long name on its line, and gives it whole in its title', async () => {
    const long = 'a role with a very long name that does not fit in the column';
    repository.list.mockResolvedValue([{ ...owner, key: 'r-1', name: long, builtin: false }]);
    render(RolesList);

    const name = await screen.findByRole('button', { name: long });
    expect(name).toHaveClass('truncate');
    expect(name).toHaveAttribute('data-hint', long);
  });

  it('keeps the table and its header on a search with no match, then clears the filter and the search', async () => {
    render(RolesList);
    await screen.findByText('Workspace owner');

    await userEvent.click(screen.getByRole('radio', { name: /Instance/ }));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search roles' }), 'nobody');

    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('columnheader').length).toBeGreaterThan(0);
    const state = within(table).getByRole('heading', { name: 'No role matches' });
    expect(within(table).getByText('Try another filter or another search.')).toBeInTheDocument();
    expect(state.closest('[data-slot="empty-state"]')).toHaveAttribute('data-size', 'compact');

    await userEvent.click(within(table).getByRole('button', { name: 'Clear filters' }));

    expect(screen.getByText('Workspace owner')).toBeInTheDocument();
    const search = screen.getByRole('searchbox', { name: 'Search roles' });
    expect(search).toHaveValue('');
    expect(search).toHaveFocus();
    expect(screen.getByRole('radio', { name: /All/ })).toBeChecked();
  });

  it('shows the no-match state with one fade, in the width of the frame that scrolls the table', async () => {
    render(RolesList);
    await screen.findByText('Workspace owner');

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search roles' }), 'nobody');

    const heading = screen.getByRole('heading', { name: 'No role matches' });
    const state = heading.closest<HTMLElement>('[data-slot="empty-state"]')!;
    // A `TableRow` fades in too: the row of the state is a plain row.
    expect(state.closest('tr')).not.toHaveAttribute('data-slot', 'table-row');
    // jsdom has no layout. The frame is the container, and the state has its width and sticks
    // to its left edge: a frame narrower than the table does not cut the state.
    expect(screen.getByRole('table').closest('[data-slot="table-frame"]')).toHaveClass('@container');
    expect(state.parentElement).toHaveClass('sticky', 'left-0', 'w-[100cqw]');
  });

  describe('when a read fails', () => {
    const down = (rpc: string) =>
      new ScyllaError('down', { code: 'UNAVAILABLE', rpc: `/roles.RoleService/${rpc}` });

    it('shows the same error state as the roles when only the catalog fails, with its own trace', async () => {
      repository.catalog = vi.fn().mockRejectedValue(down('ListPermissionCatalog'));
      render(RolesList);

      const alert = await screen.findByRole('alert');
      expect(
        within(alert).getByRole('heading', { level: 2, name: "We couldn't load the roles" }),
      ).toBeInTheDocument();
      expect(within(alert).getByText('UNAVAILABLE · ListPermissionCatalog')).toBeInTheDocument();
    });

    it('reads the roles and the catalog again with one click, and keeps one error state until both load', async () => {
      let roles!: (value: RoleEntity[]) => void;
      let catalog!: (value: never[]) => void;
      repository.list = vi
        .fn()
        .mockRejectedValueOnce(down('ListRoles'))
        .mockReturnValueOnce(new Promise(resolve => (roles = resolve)));
      repository.catalog = vi
        .fn()
        .mockRejectedValueOnce(down('ListPermissionCatalog'))
        .mockReturnValueOnce(new Promise(resolve => (catalog = resolve)));
      render(RolesList);
      const alert = await screen.findByRole('alert');
      const button = within(alert).getByRole('button', { name: 'Try again' });

      await userEvent.click(button);

      expect(repository.list).toHaveBeenCalledTimes(2);
      expect(repository.catalog).toHaveBeenCalledTimes(2);
      roles([owner]);
      // The roles are back, the catalog still runs: the same state, still busy, with its trace.
      await new Promise(resolve => setTimeout(resolve));
      expect(screen.getByRole('alert')).toBe(alert);
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(within(alert).getByText('UNAVAILABLE · ListRoles')).toBeInTheDocument();

      catalog([]);
      expect(await screen.findByText('Workspace owner')).toBeInTheDocument();
    });
  });
});
