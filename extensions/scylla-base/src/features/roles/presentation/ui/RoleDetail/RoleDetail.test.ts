import { onlineManager } from '@tanstack/query-core';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { getQueryClient } from '@scylla/core-sdk';
import { leaves } from '@test/layout.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { findFloating, render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import RoleDetail from './RoleDetail.svelte';

const role = {
  key: 'r-1',
  name: 'Release',
  description: '',
  level: 'workspace',
  holder: 'people',
  grantName: 'r-1',
  builtin: false,
  fullControl: false,
  permissions: [],
  holderCount: 0,
};

let get: ReturnType<typeof vi.fn>;
let catalog: ReturnType<typeof vi.fn>;
let holders: ReturnType<typeof vi.fn>;
let list: ReturnType<typeof vi.fn>;
let remove: ReturnType<typeof vi.fn<(id: string, moveTo?: string) => Promise<void>>>;
let cache: ReturnType<typeof withQueryClient>;
let restoreRegistry: () => void;
let navigator: ReturnType<typeof installTestNavigator>;

beforeEach(() => {
  get = vi.fn().mockResolvedValue(role);
  catalog = vi.fn().mockResolvedValue([]);
  holders = vi.fn().mockResolvedValue({ holders: [], total: 0 });
  list = vi.fn().mockResolvedValue([]);
  remove = vi.fn().mockResolvedValue(undefined);
  cache = withQueryClient();
  navigator = installTestNavigator({ params: { roleKey: 'r-1' } });
  restoreRegistry = withRegistry({
    roles: {
      roleRepository: {
        get,
        holders,
        catalog,
        list,
        remove,
      },
    },
    access: { accessRepository: { heldPermissions: vi.fn().mockResolvedValue(new Set()) } },
  });
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
});

afterEach(() => {
  restoreRegistry();
  cache.restore();
  navigator.restore();
});

describe('RoleDetail', () => {
  it('shapes the loading state as the page: the header, the table of the permissions, then the card', () => {
    get.mockReturnValue(new Promise(() => {}));
    render(RoleDetail);

    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(skeleton.querySelector('[data-part="role-skeleton-header"]')).toBeInTheDocument();
    expect(skeleton.querySelectorAll('[data-part="role-skeleton-row"]')).toHaveLength(8);
    expect(skeleton.querySelector('[data-part="role-skeleton-about"]')).toBeInTheDocument();
  });

  it('keeps the header on an error, with the kind of the page as its title', async () => {
    get.mockRejectedValue(new Error('raw text'));
    render(RoleDetail);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Role' })).toBeInTheDocument();
  });

  const ABSENT = "This role doesn't exist, or you don't have access to it.";

  it.each(['NOT_FOUND', 'PERMISSION_DENIED'] as const)(
    'says that the role does not exist, or that nobody shows it, for %s',
    async code => {
      get.mockRejectedValue(new ScyllaError('raw text', { code }));
      render(RoleDetail, {});

      expect(await screen.findByRole('alert')).toHaveTextContent(ABSENT);
    },
  );

  it('does not say that the role does not exist when the server did not answer, and tries again in place', async () => {
    const error = new ScyllaError('raw text', { code: 'UNAVAILABLE' });
    get.mockRejectedValue(error);
    render(RoleDetail, {});

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(error.userMessage());
    expect(alert).not.toHaveTextContent('does not exist');

    let arrive: (value: unknown) => void = () => undefined;
    get.mockReturnValue(new Promise(resolve => (arrive = resolve)));
    const retry = within(alert).getByRole('button', { name: 'Try again' });
    await userEvent.click(retry);
    await waitFor(() => expect(retry).toHaveAttribute('aria-disabled', 'true'));
    expect(screen.getByRole('alert')).toBe(alert);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    arrive(role);
    expect(await screen.findByDisplayValue('Release')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says that the network is off, then loads the role when it comes back', async () => {
    // The provider of the app mounts the client: it follows the network.
    getQueryClient().mount();
    onlineManager.setOnline(false);
    try {
      render(RoleDetail, {});
      await new Promise(resolve => setTimeout(resolve, 20));

      expect(get).not.toHaveBeenCalled();
      const alert = screen.getByRole('alert');
      expect(within(alert).getByRole('heading', { name: "You're offline" })).toBeInTheDocument();
      expect(within(alert).queryByRole('button')).not.toBeInTheDocument();
    } finally {
      onlineManager.setOnline(true);
    }
    expect(await screen.findByDisplayValue('Release')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    getQueryClient().unmount();
  });

  it('keeps the draft of the editor when a refetch fails', async () => {
    render(RoleDetail, {});
    const name = await screen.findByDisplayValue('Release');
    await fireEvent.input(name, { target: { value: 'Unsaved draft' } });

    get.mockRejectedValue(new ScyllaError('down'));
    await getQueryClient().refetchQueries({ type: 'active' });
    await new Promise(resolve => setTimeout(resolve, 20));

    expect(get).toHaveBeenCalledTimes(2);
    expect(screen.getByDisplayValue('Unsaved draft')).toBeInTheDocument();
  });

  it('fades a built-in role in one time: its badges have no motion of their own', async () => {
    get.mockResolvedValue({ ...role, name: 'Viewer', builtin: true });
    const { container } = render(RoleDetail, {});
    const about = await screen.findByRole('heading', { name: 'About this role' });

    await waitFor(() => {
      const animated = vi.mocked(Element.prototype.animate).mock.contexts as Element[];
      const inPage = animated.filter(element => container.contains(element));
      expect(inPage).toHaveLength(1);
      // The header stays still: only the parts under it fade in.
      expect(inPage[0]).toContainElement(about);
      expect(inPage[0].querySelector('h1')).toBeNull();
    });
  });

  describe('the catalog of the permissions', () => {
    const areas = [
      {
        id: 'workspace',
        level: 'workspace',
        machine: false,
        permissions: [
          { id: 'workspace.view', action: 'view', dependsOn: [], implicit: false },
          { id: 'workspace.edit', action: 'edit', dependsOn: [], implicit: false },
        ],
      },
    ];
    const builtIn = { ...role, name: 'Viewer', builtin: true, permissions: ['workspace.view'] };

    it('gives no count and no empty table while it loads', async () => {
      get.mockResolvedValue(builtIn);
      catalog.mockReturnValue(new Promise(() => {}));
      render(RoleDetail, {});

      await screen.findByRole('heading', { level: 1, name: 'Viewer' });
      expect(screen.getByRole('status', { name: 'Loading…' })).toBeInTheDocument();
      expect(screen.queryByText(/of 0/)).not.toBeInTheDocument();
    });

    it('shows its failure in the place of the table, then the table and the count after "Try again"', async () => {
      get.mockResolvedValue(builtIn);
      catalog.mockRejectedValue(new Error('raw text'));
      render(RoleDetail, {});

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveAttribute('data-size', 'compact');
      expect(alert).toHaveTextContent("We couldn't load the permissions");
      expect(screen.getByRole('heading', { level: 1, name: 'Viewer' })).toBeInTheDocument();
      expect(screen.queryByText(/of 0/)).not.toBeInTheDocument();

      let arrive: (value: unknown) => void = () => undefined;
      catalog.mockReturnValue(new Promise(resolve => (arrive = resolve)));
      const retry = within(alert).getByRole('button', { name: 'Try again' });
      await userEvent.click(retry);
      await waitFor(() => expect(retry).toHaveAttribute('aria-disabled', 'true'));
      expect(screen.getByRole('alert')).toBe(alert);

      arrive(areas);
      expect(await screen.findByRole('tab', { name: /^Workspace/ })).toBeInTheDocument();
      expect(screen.getByText(/^1 of 2 · \S/)).toBeInTheDocument();
      expect(leaves(alert)).toBe(true);
    });

    it('keeps the table when a refresh fails', async () => {
      get.mockResolvedValue(builtIn);
      catalog.mockResolvedValue(areas);
      render(RoleDetail, {});
      const tab = await screen.findByRole('tab', { name: /^Workspace/ });
      catalog.mockRejectedValue(new Error('raw text'));

      await getQueryClient().refetchQueries();

      expect(screen.getByRole('tab', { name: /^Workspace/ })).toBe(tab);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  it('starts a built-in role with its header, with no link back to the list', async () => {
    get.mockResolvedValue({ ...role, name: 'Viewer', builtin: true });
    render(RoleDetail, {});

    const title = await screen.findByRole('heading', { level: 1, name: 'Viewer' });
    expect(title.closest('header')?.parentElement?.firstElementChild?.tagName).toBe('HEADER');
    expect(screen.queryByRole('button', { name: 'Roles' })).not.toBeInTheDocument();
  });

  it('tells if each holder of a built-in role is a person, a runner or another app', async () => {
    get.mockResolvedValue({ ...role, name: 'Runner pool', builtin: true, holder: 'apps' });
    const holder = (actorId: string, displayName: string, actorKind: string, runner: boolean) => ({
      actorId,
      actorKind,
      displayName,
      handle: '',
      runner,
      scopeKind: 'workspace',
      scopeId: 'w-1',
      scopeName: 'Acme',
    });
    holders.mockResolvedValue({
      holders: [
        holder('a-1', 'build-runner-01', 'app', true),
        holder('a-2', 'github-ci', 'app', false),
        holder('u-1', 'Ada Lovelace', 'user', false),
      ],
      total: 3,
    });
    render(RoleDetail, {});

    const row = async (name: string) => (await screen.findByText(name)).closest('li') as HTMLElement;
    expect(within(await row('build-runner-01')).getByText('Runner')).toBeInTheDocument();
    expect(within(await row('github-ci')).getByText('App')).toBeInTheDocument();
    const person = await row('Ada Lovelace');
    expect(within(person).queryByText('Runner')).not.toBeInTheDocument();
    expect(within(person).getByText('AL')).toBeInTheDocument();
  });

  describe('reads nothing about a role after its delete', () => {
    beforeEach(() => {
      navigator.restore();
      navigator = installTestNavigator({
        pathname: '/admin/roles/r-1',
        params: { roleKey: 'r-1' },
      });
    });

    const openDelete = async () => {
      render(RoleDetail, {});
      await userEvent.click(await screen.findByRole('button', { name: /^Actions of/ }));
      await userEvent.click(await findFloating('menuitem', 'Delete'));
      return within(await screen.findByRole('dialog'));
    };

    const expectNoRead = async (confirm: HTMLElement) => {
      const reads = { get: get.mock.calls.length, holders: holders.mock.calls.length };
      const lists = list.mock.calls.length;
      // The server refuses each read of a role that is gone.
      remove.mockImplementation(() => {
        get.mockRejectedValue(new ScyllaError('gone'));
        holders.mockRejectedValue(new ScyllaError('gone'));
        return Promise.resolve();
      });

      await userEvent.click(confirm);

      await waitFor(() =>
        expect(navigator.navigate).toHaveBeenCalledWith('/admin/roles', undefined),
      );
      await new Promise(resolve => setTimeout(resolve, 20));
      expect(remove).toHaveBeenCalledOnce();
      expect(get).toHaveBeenCalledTimes(reads.get);
      expect(holders).toHaveBeenCalledTimes(reads.holders);
      expect(list.mock.calls.length).toBeGreaterThan(lists);
      // The page keeps the role until the list takes its place.
      expect(screen.getByDisplayValue('Release')).toBeInTheDocument();
    };

    it('with no holder', async () => {
      const dialog = await openDelete();
      await expectNoRead(dialog.getByRole('button', { name: 'Delete' }));
    });

    it('with holders that move to another role', async () => {
      get.mockResolvedValue({ ...role, holderCount: 1 });
      holders.mockResolvedValue({
        holders: [{ actorId: 'u-1', displayName: 'Ada Lovelace' }],
        total: 1,
      });
      list.mockResolvedValue([role, { ...role, key: 'qa', name: 'Quality', grantName: 'grant-qa' }]);
      const dialog = await openDelete();
      expect(await dialog.findByText('Ada Lovelace')).toBeInTheDocument();
      await userEvent.click(dialog.getByRole('combobox'));
      await userEvent.click(await findFloating('option', 'Quality'));

      await expectNoRead(dialog.getByRole('button', { name: 'Move holders and delete' }));
      expect(remove).toHaveBeenCalledWith('r-1', 'grant-qa');
    });
  });
});
