import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { cardLayoutWidthOf } from '@scylla/ui';
import { getQueryClient } from '@scylla/core-sdk';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { addRow, expectAddRow } from '@test/add-row.ts';
import { withLocale } from '@test/i18n.ts';
import { sizeListSkeletons, skeletonCardHeights } from '@test/layout.ts';
import { findFloating, render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import UserAdminPage from '../UserAdmin.page.svelte';
import {
  USER_CARDS_BELOW_PX,
  userColumns,
  type UserCells,
} from '../user-table/user-table.columns.ts';

let teardown: Array<() => void> = [];
let repository: Record<string, ReturnType<typeof vi.fn>>;

beforeEach(() => {
  permissionsStore.setState({
    permissions: {
      scopes: [
        {
          scope: PermissionScope.SYSTEM,
          scopeId: '',
          access: { kind: 'restricted', permissions: [Permission.LIST_USERS] },
        },
      ],
    },
  });
  repository = {
    getAll: vi.fn().mockReturnValue(new Promise(() => {})),
    getMe: vi.fn().mockResolvedValue({ id: 'admin-1', username: 'root', isActive: true }),
  };
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({
      user: { userRepository: repository },
      roles: { roleRepository: { list: vi.fn().mockResolvedValue([]) } },
    }),
  ];
});

afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

describe('UserAdminPage', () => {
  it('shows the header and the rows of the table at their height while the users load', () => {
    render(UserAdminPage);

    expect(screen.getByRole('heading', { level: 1, name: 'Users' })).toBeInTheDocument();
    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    expect(skeleton).toHaveAttribute('data-variant', 'table');
    const rows = skeleton.querySelectorAll<HTMLElement>('[data-part="list-skeleton-row"]');
    expect(rows).toHaveLength(5);
    expect(rows[0]?.style.height).toBe('56px');
    // The bar of the search field comes first, at the height of the field: 44 px on a phone.
    const search = document.querySelector('[data-part="user-search-skeleton"]');
    expect(search?.parentElement?.firstElementChild).toBe(search);
    expect(search).toHaveClass('h-11', 'md:h-8', 'md:w-72');
  });

  it('shows skeleton cards of the height of the real ones, below the width where the table is cards', () => {
    const limit = cardLayoutWidthOf(userColumns({} as UserCells));
    expect(USER_CARDS_BELOW_PX).toBe(limit);

    sizeListSkeletons(limit - 1);
    render(UserAdminPage);
    expect(skeletonCardHeights()).toEqual(Array(5).fill('90.5px'));
    cleanup();

    sizeListSkeletons(limit);
    render(UserAdminPage);
    expect(skeletonCardHeights()).toEqual([]);
  });

  const CARD_STEPS: Record<string, [width: number, height: string][]> = {
    en: [
      [333, '138.5px'],
      [423, '138.5px'],
      [424, '116.5px'],
      [474, '116.5px'],
      [475, '112.5px'],
      [631, '112.5px'],
      [632, '90.5px'],
    ],
    fr: [
      [333, '138.5px'],
      [478, '138.5px'],
      [479, '116.5px'],
      [578, '116.5px'],
      [579, '112.5px'],
      [677, '112.5px'],
    ],
  };
  describe.each(Object.entries(CARD_STEPS))('in %s', (locale, steps) => {
    withLocale(locale, {});

    it.each(steps)(
      'gives the skeleton cards the height of the usual card in a box of %i px: %s',
      (width, height) => {
        sizeListSkeletons(width);
        render(UserAdminPage);

        expect(skeletonCardHeights()).toEqual(Array(5).fill(height));
      },
    );
  });

  describe('in a language with no measured steps', () => {
    withLocale('de', {});

    it('gives the skeleton cards the English steps', () => {
      sizeListSkeletons(632);
      render(UserAdminPage);

      expect(skeletonCardHeights()).toEqual(Array(5).fill('90.5px'));
    });
  });

  it('puts the search field first in the toolbar, with "/" to reach it from the page', async () => {
    repository.getAll.mockResolvedValue({
      items: [{ id: 'user-1', username: 'alice', isActive: true }],
    });
    render(UserAdminPage);
    const search = await screen.findByRole('searchbox', { name: 'Search users' });
    const filter = screen.getByRole('group', { name: 'Filter the users' });

    expect(search.compareDocumentPosition(filter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(search).toHaveAttribute('aria-keyshortcuts', '/');
    await userEvent.keyboard('/');
    expect(search).toHaveFocus();
  });

  it('keeps the table on a search with no match, then clears the filter and the search', async () => {
    repository.getAll.mockResolvedValue({
      items: [{ id: 'user-1', username: 'alice', isActive: true }],
    });
    render(UserAdminPage);
    const search = await screen.findByRole('searchbox', { name: 'Search users' });
    await userEvent.click(screen.getByRole('radio', { name: 'With an instance role 0' }));
    await userEvent.type(search, 'zoe');

    const table = within(screen.getByRole('table'));
    expect(table.getByRole('columnheader', { name: 'User' })).toBeInTheDocument();
    expect(table.getByRole('heading', { name: 'No user matches' })).toBeInTheDocument();

    await userEvent.click(table.getByRole('button', { name: 'Clear filters' }));

    expect(search).toHaveValue('');
    expect(search).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'All 1' })).toBeChecked();
    expect(screen.getByText('alice')).toBeInTheDocument();
  });

  it('keeps the name in the title of the roles dialog while the dialog closes', async () => {
    permissionsStore.setState({
      permissions: {
        scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
      },
    });
    repository.getAll.mockResolvedValue({
      items: [{ id: 'user-1', username: 'alice', isActive: true }],
    });
    render(UserAdminPage);
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for alice' }));
    await userEvent.click(await findFloating('menuitem', 'Change instance roles'));
    const dialog = await screen.findByRole('dialog');
    const text = dialog.textContent;

    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(within(dialog).getByRole('heading', { level: 2, hidden: true })).toHaveTextContent('alice');
    expect(dialog.textContent).toBe(text);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('keeps the users when a refresh fails', async () => {
    repository.getAll.mockResolvedValue({
      items: [{ id: 'user-1', username: 'alice', isActive: true }],
    });
    render(UserAdminPage);
    await screen.findByRole('button', { name: 'Actions for alice' });
    const calls = repository.getAll.mock.calls.length;
    repository.getAll.mockRejectedValue(new ScyllaError('down', { code: 'INTERNAL' }));

    await getQueryClient().refetchQueries();

    expect(repository.getAll.mock.calls.length).toBeGreaterThan(calls);
    expect(screen.queryByText("We couldn't load the users")).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Actions for alice' })).toBeInTheDocument();
  });

  it('shows the note under the table with the table, not under the rows that load', async () => {
    let arrive: (value: unknown) => void = () => undefined;
    repository.getAll.mockReturnValue(new Promise(resolve => (arrive = resolve)));
    render(UserAdminPage);
    expect(screen.getByRole('status', { name: 'Loading…' })).toBeInTheDocument();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();

    arrive({ items: [], pagination: undefined });

    expect(await screen.findByRole('complementary')).toBeInTheDocument();
  });

  it('keeps the header above the error of the list', async () => {
    repository.getAll.mockRejectedValue(new ScyllaError('down', { code: 'INTERNAL' }));
    render(UserAdminPage);

    expect(await screen.findByText("We couldn't load the users")).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Users' })).toBeInTheDocument();
  });
});

describe('the end of the list', () => {
  it('opens the form of a new user, and goes away in a search', async () => {
    repository.getAll.mockResolvedValue({
      items: [{ id: 'user-1', username: 'alice', isActive: true }],
    });
    permissionsStore.setState({
      permissions: {
        scopes: [
          {
            scope: PermissionScope.SYSTEM,
            scopeId: '',
            access: {
              kind: 'restricted',
              permissions: [Permission.LIST_USERS, Permission.CREATE_USER],
            },
          },
        ],
      },
    });
    render(UserAdminPage);
    await expectAddRow('Add user');

    await userEvent.type(screen.getByRole('searchbox'), 'ali');
    await expectAddRow(null);
    await userEvent.clear(screen.getByRole('searchbox'));
    await expectAddRow('Add user');

    await userEvent.click(addRow()!);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('is not there for a person who may not create a user', async () => {
    repository.getAll.mockResolvedValue({
      items: [{ id: 'user-1', username: 'alice', isActive: true }],
    });
    render(UserAdminPage);

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(addRow()).toBeNull();
  });
});
