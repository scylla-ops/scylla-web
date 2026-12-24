import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { cardLayoutWidthOf } from '@scylla/ui';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { getQueryClient } from '@scylla/core-sdk';
import { addRow, expectAddRow } from '@test/add-row.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { entersWith, sizeListSkeletons, skeletonCardHeights } from '@test/layout.ts';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import { expectLeftColumns } from '@test/table.ts';
import type {
  WorkspaceEntity,
  WorkspacePage,
  WorkspaceSearch,
} from '@base/features/workspace/domain/entities/workspace.entity.ts';
import WorkspaceAdmin from './WorkspaceAdmin.page.svelte';
import {
  WORKSPACE_CARDS_BELOW_PX,
  workspaceColumns,
  type WorkspaceCells,
} from './workspace-admin.columns.ts';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

Element.prototype.getAnimations ??= () => [];

const personal = (id: string, owner: string, email: string): WorkspaceEntity => ({
  id,
  name: 'Personal',
  slug: `personal-${id}`,
  personalTokensEnabled: true,
  timeZone: 'UTC',
  createdAt: new Date('2026-11-01T10:00:00Z'),
  owner: { id: `user-${id}`, username: owner.toLowerCase(), displayName: owner, email },
  memberCount: 3,
  projectCount: 7,
  role: '',
});

const alice: WorkspaceEntity = {
  ...personal('ws-1', 'Alice Martin', 'alice@example.test'),
  icon: { kind: 'glyph', name: 'rocket', color: 'chart-2' },
};
const bob = personal('ws-2', 'Bob Stone', 'bob@example.test');

let teardown: Array<() => void> = [];
let navigator: ReturnType<typeof installTestNavigator>;
let create: ReturnType<typeof vi.fn>;
let listAll: ReturnType<typeof vi.fn<(search: WorkspaceSearch) => Promise<WorkspacePage>>>;

const setUp = (search = '') => {
  navigator = installTestNavigator({ pathname: '/admin/workspaces', search });
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({ workspace: { workspaceRepository: { listAll, create } } }),
    navigator.restore,
  ];
  render(WorkspaceAdmin);
};

/** The search of the last call to the server. */
const lastSearch = () => listAll.mock.lastCall?.[0];

beforeEach(() => {
  vi.clearAllMocks();
  contextStore.setState({ workspace: { id: null, name: null, slug: null } });
  create = vi.fn().mockResolvedValue({ id: 'ws-9', name: 'Zed', slug: 'zed' });
  // Two pages: the token of the second page is `t2`.
  listAll = vi.fn((search: WorkspaceSearch) =>
    Promise.resolve(
      search.pageToken === 't2'
        ? { items: [bob], nextToken: '', total: 21 }
        : { items: [alice], nextToken: 't2', total: 21 },
    ),
  );
});

afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

describe('WorkspaceAdmin', () => {
  it('shapes the loading state as the table, under the one title of the page', () => {
    listAll = vi.fn(() => new Promise<WorkspacePage>(() => {}));
    setUp();

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    expect(skeleton).toHaveAttribute('data-variant', 'table');
    // The frame of the table comes first: no second title bar above it.
    expect(skeleton.firstElementChild).toHaveAttribute('data-part', 'list-skeleton-frame');
    const rows = skeleton.querySelectorAll<HTMLElement>('[data-part="list-skeleton-row"]');
    expect([...rows].map(row => row.style.height)).toEqual(Array(5).fill('56px'));
  });

  it('keeps the workspaces when a refresh fails', async () => {
    setUp();
    await screen.findByText('Alice Martin');
    listAll.mockRejectedValue(new Error('down'));

    await getQueryClient().refetchQueries();

    expect(listAll).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Alice Martin')).toBeInTheDocument();
  });

  it('measures the list again when a workspace goes, and not for a search', async () => {
    let all = [alice, bob];
    listAll = vi.fn(({ query }: WorkspaceSearch) => {
      const items = query ? [alice] : all;
      return Promise.resolve({ items, nextToken: '', total: items.length });
    });
    setUp();
    await screen.findByText('Bob Stone');
    const removals = vi.spyOn(CSSStyleDeclaration.prototype, 'removeProperty');
    const measured = () => removals.mock.calls.filter(([name]) => name === 'min-height').length;

    await userEvent.type(screen.getByRole('searchbox'), 'alice');
    await waitFor(() => expect(screen.queryByText('Bob Stone')).not.toBeInTheDocument());
    await userEvent.clear(screen.getByRole('searchbox'));
    await screen.findByText('Bob Stone');
    expect(measured()).toBe(0);

    all = [alice];
    await getQueryClient().refetchQueries();
    await waitFor(() => expect(measured()).toBe(1));
    removals.mockRestore();
  });

  it('shows skeleton cards of the height of the real ones, below the width where the table is cards', () => {
    listAll = vi.fn(() => new Promise<WorkspacePage>(() => {}));
    const limit = cardLayoutWidthOf(workspaceColumns({} as WorkspaceCells));
    expect(WORKSPACE_CARDS_BELOW_PX).toBe(limit);

    sizeListSkeletons(limit - 1);
    setUp();
    expect(skeletonCardHeights()).toEqual(Array(5).fill('120.5px'));
    cleanup();

    sizeListSkeletons(limit);
    setUp();
    expect(skeletonCardHeights()).toEqual([]);
  });

  it.each([
    [333, '142.5px'],
    [499, '142.5px'],
    [500, '120.5px'],
  ])('gives the skeleton cards the height of the usual card in a box of %i px: %s', (width, height) => {
    listAll = vi.fn(() => new Promise<WorkspacePage>(() => {}));
    sizeListSkeletons(width);
    setUp();

    expect(skeletonCardHeights()).toEqual(Array(5).fill(height));
  });

  it.each([
    ['the list', { items: [alice], nextToken: '', total: 1 }, 'Alice Martin'],
    ['the empty state', { items: [], nextToken: '', total: 0 }, 'No workspace matches'],
  ])('fades in %s when it replaces the skeleton', async (_, answer, text) => {
    let arrive = (_page: WorkspacePage) => {};
    listAll = vi.fn(() => new Promise<WorkspacePage>(resolve => (arrive = resolve)));
    setUp();
    vi.mocked(Element.prototype.animate).mockClear();

    arrive(answer);

    expect(entersWith(await screen.findByText(text))).toBe(true);
  });

  it('puts each column at the left', async () => {
    setUp();
    await screen.findByText('Alice Martin');

    expectLeftColumns();
  });

  it('shows each workspace with its owner, its email and its counts', async () => {
    setUp();

    expect(await screen.findByText('Alice Martin')).toBeInTheDocument();
    expect(screen.getByText('alice@example.test')).toBeInTheDocument();
    const name = screen.getByRole('button', { name: 'Open the workspace Personal' });
    // A long name ends with an ellipsis: its title holds it whole, with the slug.
    expect(name).toHaveAttribute('data-hint', 'Personal (personal-ws-1)');
    // The icon of the workspace, before its name.
    expect(name.parentElement?.querySelector('[data-slot="workspace-icon"] svg')).toHaveAttribute(
      'stroke',
      'var(--chart-2)',
    );
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(lastSearch()).toEqual({
      query: '',
      order: 'name',
      othersOnly: false,
      pageSize: 20,
      pageToken: '',
    });
  });

  it('starts with the search of the switcher', async () => {
    setUp('?q=alice');

    await screen.findByText('Alice Martin');

    expect(screen.getByRole('searchbox')).toHaveValue('alice');
    expect(lastSearch()?.query).toBe('alice');
  });

  it('searches on the server by the owner, from the first page', async () => {
    setUp();
    await screen.findByText('Alice Martin');
    await fireEvent.click(screen.getByLabelText('Go to next page'));
    await waitFor(() => expect(lastSearch()?.pageToken).toBe('t2'));

    await userEvent.type(screen.getByRole('searchbox'), 'martin');

    await waitFor(() => expect(lastSearch()).toMatchObject({ query: 'martin', pageToken: '' }));
  });

  it('goes to the next page with the token of the server, and back', async () => {
    setUp();
    await screen.findByText('Alice Martin');

    await fireEvent.click(screen.getByLabelText('Go to next page'));

    expect(await screen.findByText('Bob Stone')).toBeInTheDocument();
    expect(lastSearch()?.pageToken).toBe('t2');
    expect(screen.getByText('2 / 2')).toBeInTheDocument();

    await fireEvent.click(screen.getByLabelText('Go to previous page'));

    expect(await screen.findByText('Alice Martin')).toBeInTheDocument();
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
  });

  it('opens a workspace from its name, with the keyboard', async () => {
    setUp();
    const open = await screen.findByRole('button', { name: 'Open the workspace Personal' });

    open.focus();
    await userEvent.keyboard('{Enter}');

    expect(contextStore.getState().workspace).toEqual({
      id: 'ws-1',
      name: 'Personal',
      slug: 'personal-ws-1',
    });
    expect(navigator.navigate).toHaveBeenCalledTimes(1);
    expect(navigator.navigate).toHaveBeenCalledWith('/personal-ws-1/dashboard', undefined);
  });

  it('reaches the search field with "/" from the page', async () => {
    listAll.mockResolvedValue({ items: [], nextToken: '', total: 0 });
    setUp('');
    const search = await screen.findByRole('searchbox', { name: 'Find a workspace or an owner' });

    expect(search).toHaveAttribute('aria-keyshortcuts', '/');
    await userEvent.keyboard('/');
    expect(search).toHaveFocus();
  });

  it('keeps the table when no workspace matches, then clears the search and focuses it', async () => {
    listAll.mockResolvedValue({ items: [], nextToken: '', total: 0 });
    setUp('?q=nobody');

    const table = within(await screen.findByRole('table'));
    expect(table.getAllByRole('columnheader').length).toBeGreaterThan(0);
    expect(await table.findByRole('heading', { name: 'No workspace matches' })).toBeInTheDocument();
    expect(table.getByText('Try another search.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Go to next page')).not.toBeInTheDocument();

    await userEvent.click(table.getByRole('button', { name: 'Clear search' }));

    const search = screen.getByRole('searchbox', { name: 'Find a workspace or an owner' });
    expect(search).toHaveValue('');
    expect(search).toHaveFocus();
    await waitFor(() => expect(lastSearch()?.query).toBe(''));
  });

  it('keeps the action of the state until the list of the cleared search comes', async () => {
    listAll.mockResolvedValue({ items: [], nextToken: '', total: 0 });
    setUp('?q=nobody');
    const table = within(await screen.findByRole('table'));
    await table.findByRole('heading', { name: 'No workspace matches' });

    await userEvent.click(table.getByRole('button', { name: 'Clear search' }));

    // The list still has the old search for the pause of the search: the state does not change.
    expect(lastSearch()?.query).toBe('nobody');
    expect(table.getByRole('button', { name: 'Clear search' })).toBeInTheDocument();
    await waitFor(() => expect(lastSearch()?.query).toBe(''));
  });

  it('offers no action when the list is empty with no search', async () => {
    listAll.mockResolvedValue({ items: [], nextToken: '', total: 0 });
    setUp();

    const heading = await screen.findByRole('heading', { name: 'No workspace matches' });
    const state = heading.closest<HTMLElement>('[data-slot="empty-state"]')!;
    expect(within(state).queryByRole('button')).toBeNull();
  });
});

describe('a new workspace', () => {
  const allow = () =>
    permissionsStore.setState({
      permissions: {
        scopes: [
          {
            scope: PermissionScope.SYSTEM,
            scopeId: '',
            access: { kind: 'restricted', permissions: [Permission.CREATE_WORKSPACE] },
          },
        ],
      },
    });
  const headerButton = () =>
    within(screen.getByRole('heading', { level: 1 }).closest('header')!).queryByRole('button', {
      name: 'New workspace',
    });

  it('stays on the page, keeps the active workspace, and reads the list again', async () => {
    allow();
    contextStore.getState().setWorkspace('ws-1', 'Acme', 'acme');
    setUp();
    await screen.findByText('Alice Martin');
    const reads = listAll.mock.calls.length;

    await userEvent.click(headerButton()!);
    await userEvent.type(await screen.findByLabelText('Workspace name'), 'Zed');
    await userEvent.click(screen.getByRole('button', { name: 'Create Workspace' }));

    await waitFor(() => expect(create).toHaveBeenCalledWith('Zed', undefined));
    await waitFor(() => expect(listAll.mock.calls.length).toBeGreaterThan(reads));
    expect(navigator.navigate).not.toHaveBeenCalled();
    expect(contextStore.getState().workspace.id).toBe('ws-1');
  });

  it('is offered at the end of the last page, not in a search', async () => {
    allow();
    listAll = vi.fn(() => Promise.resolve({ items: [alice, bob], nextToken: '', total: 2 }));
    setUp();
    await expectAddRow('New workspace');

    await userEvent.type(screen.getByRole('searchbox'), 'ali');
    await expectAddRow(null);
    await userEvent.clear(screen.getByRole('searchbox'));
    await expectAddRow('New workspace');
    await userEvent.click(addRow()!);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('is not offered under a page that has a next one', async () => {
    allow();
    setUp();
    await screen.findByText('Alice Martin');
    expect(addRow()).toBeNull();
  });

  it('is not offered to a person who may not create one', async () => {
    listAll = vi.fn(() => Promise.resolve({ items: [alice], nextToken: '', total: 1 }));
    setUp();
    await screen.findByText('Alice Martin');
    expect(headerButton()).toBeNull();
    expect(addRow()).toBeNull();
  });
});
