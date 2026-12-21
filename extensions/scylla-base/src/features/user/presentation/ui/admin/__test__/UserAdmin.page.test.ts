import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import UserAdminPage from '../UserAdmin.page.svelte';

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
  teardown = [cache.restore, withRegistry({ user: { userRepository: repository } })];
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
    expect(rows[0]?.style.height).toBe('54.5px');
    // The bar of the search field comes first, at the height of the field: 44 px on a phone.
    const search = document.querySelector('[data-part="user-search-skeleton"]');
    expect(search?.parentElement?.firstElementChild).toBe(search);
    expect(search).toHaveClass('h-11', 'md:h-8', 'md:w-72');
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

  it('keeps the header above the error of the list', async () => {
    repository.getAll.mockRejectedValue(new ScyllaError('down', { code: 'INTERNAL' }));
    render(UserAdminPage);

    expect(await screen.findByText('Error loading users')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Users' })).toBeInTheDocument();
  });
});
