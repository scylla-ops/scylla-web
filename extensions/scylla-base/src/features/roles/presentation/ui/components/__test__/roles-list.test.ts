import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { PermissionScope, permissionsStore } from '@platform/authz';
import type { RoleEntity } from '../../../../domain/entities/role.entity.ts';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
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

beforeEach(() => {
  cache = withQueryClient();
  restoreRegistry = withRegistry({
    roles: {
      roleRepository: {
        list: vi.fn().mockResolvedValue([owner]),
        catalog: vi.fn().mockResolvedValue([]),
        holders: vi.fn().mockResolvedValue({ total: 0, holders: [] }),
      },
    },
  });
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
    expect(role.closest('table')).toHaveClass('table-fixed', 'min-w-[640px]');
    expect(role).toHaveClass('w-[38%]');
    expect(screen.getByRole('columnheader', { name: 'Permissions' }).className).not.toMatch(
      /\bw-/,
    );
  });

  it('writes the description after the level in one paragraph, so that it wraps under the level', async () => {
    render(RolesList);

    const level = (await screen.findAllByText('Workspace')).find(one => one.closest('td'));
    expect(level?.parentElement).not.toHaveClass('flex');
    expect(level?.parentElement).toHaveTextContent(
      'Workspace · Full control of one workspace, also its deletion and its owners.',
    );
  });

  it('keeps the table and its header on a search with no match, then clears the filter and the search', async () => {
    render(RolesList);
    await screen.findByText('Workspace owner');

    await userEvent.click(screen.getByRole('radio', { name: /Instance/ }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Search roles' }), 'nobody');

    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('columnheader').length).toBeGreaterThan(0);
    const state = within(table).getByRole('heading', { name: 'No role matches' });
    expect(within(table).getByText('Try another filter or another search.')).toBeInTheDocument();
    expect(state.closest('[data-slot="empty-state"]')).toHaveAttribute('data-size', 'compact');

    await userEvent.click(within(table).getByRole('button', { name: 'Clear filters' }));

    expect(screen.getByText('Workspace owner')).toBeInTheDocument();
    const search = screen.getByRole('textbox', { name: 'Search roles' });
    expect(search).toHaveValue('');
    expect(search).toHaveFocus();
    expect(screen.getByRole('radio', { name: /All/ })).toBeChecked();
  });

  it('shows the no-match state with one fade, in the width of the frame that scrolls the table', async () => {
    render(RolesList);
    await screen.findByText('Workspace owner');

    await userEvent.type(screen.getByRole('textbox', { name: 'Search roles' }), 'nobody');

    const heading = screen.getByRole('heading', { name: 'No role matches' });
    const state = heading.closest<HTMLElement>('[data-slot="empty-state"]')!;
    // A `TableRow` fades in too: the row of the state is a plain row.
    expect(state.closest('tr')).not.toHaveAttribute('data-slot', 'table-row');
    // jsdom has no layout. The frame is the container, and the state has its width and sticks
    // to its left edge: a frame narrower than the table does not cut the state.
    expect(screen.getByRole('table').closest('[data-slot="table-frame"]')).toHaveClass('@container');
    expect(state.parentElement).toHaveClass('sticky', 'left-1.5', 'w-[100cqw]');
  });
});
