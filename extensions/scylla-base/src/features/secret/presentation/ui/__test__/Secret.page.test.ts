import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { toast } from 'svelte-sonner';
import { CARD_LAYOUT_WIDTH_PX, cardLayoutWidthOf } from '@scylla/ui';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { getQueryClient, navigateTo } from '@scylla/core-sdk';
import { selectionStore } from '@scylla/ui/stores';
import { addRow, expectAddRow } from '@test/add-row.ts';
import { entersWith, sizeListSkeletons, skeletonCardHeights } from '@test/layout.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { SecretRepository } from '@base/features/secret/domain/repository/secret.repository.ts';
import SecretPage from '../Secret.page.svelte';
import {
  secretColumns,
  type SecretCells,
} from '../components/SecretList/secret-list.columns.ts';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), warning: vi.fn() } }));

let teardown: Array<() => void> = [];
let create: ReturnType<typeof vi.fn>;
let deleteById: ReturnType<typeof vi.fn<(id: string) => Promise<void>>>;
let listByProjectId: ReturnType<typeof vi.fn<(...args: unknown[]) => Promise<unknown>>>;

const grant = (permissions: Permission[]) =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        {
          scope: PermissionScope.PROJECT,
          scopeId: 'project-1',
          access: { kind: 'restricted', permissions },
        },
      ],
    },
  });

const emptyState = async () =>
  (await screen.findByText('No secret yet')).closest<HTMLElement>('[data-slot="empty-state"]')!;

beforeEach(() => {
  create = vi.fn().mockResolvedValue({ id: 'secret-1', projectId: 'project-1', name: 'TOKEN' });
  deleteById = vi.fn<(id: string) => Promise<void>>().mockResolvedValue(undefined);
  listByProjectId = vi.fn().mockResolvedValue([]);
  const repository = {
    listByProjectId: (...args: unknown[]) => listByProjectId(...args),
    create,
    update: vi.fn(),
    listPipelinesUsing: vi.fn(),
    deleteById,
  } as unknown as SecretRepository;
  const cache = withQueryClient();
  teardown = [cache.restore, withRegistry({ secret: { secretRepository: repository } })];
  selectionStore.setState({ selectedIds: {} });
});

afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

describe('the "+" of the sidebar', () => {
  let navigator: ReturnType<typeof installTestNavigator>;

  beforeEach(() => {
    navigator = installTestNavigator({ pathname: '/acme/projects/project-1/secrets' });
  });

  afterEach(() => navigator.restore());

  it('opens the form of a new secret, and opens it again on the open page', async () => {
    grant([Permission.LIST_SECRETS, Permission.CREATE_SECRET]);
    render(SecretPage, { projectId: 'project-1' });
    await emptyState();

    for (let press = 0; press < 2; press++) {
      navigateTo('/acme/projects/project-1/secrets?add');
      expect(await screen.findByRole('dialog', { name: 'Create secret' })).toBeInTheDocument();
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    }
  });

  it('opens nothing for a person who may not create a secret', async () => {
    grant([Permission.LIST_SECRETS]);
    render(SecretPage, { projectId: 'project-1' });
    await emptyState();

    navigateTo('/acme/projects/project-1/secrets?add');

    await waitFor(() =>
      expect(navigator.navigate).toHaveBeenLastCalledWith('/acme/projects/project-1/secrets', {
        replace: true,
      }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('SecretPage', () => {
  it('shapes the loading state as the table of the secrets', () => {
    grant([Permission.LIST_SECRETS]);
    listByProjectId.mockReturnValue(new Promise(() => {}));
    render(SecretPage, { projectId: 'project-1' });

    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    expect(skeleton).toHaveAttribute('data-variant', 'table');
    const rows = skeleton.querySelectorAll<HTMLElement>('[data-part="list-skeleton-row"]');
    expect([...rows].map(row => row.style.height)).toEqual(Array(5).fill('56px'));
  });

  it('shows skeleton cards of the height of the real ones, below the width where the table is cards', () => {
    grant([Permission.LIST_SECRETS]);
    listByProjectId.mockReturnValue(new Promise(() => {}));
    const limit = cardLayoutWidthOf(secretColumns({} as SecretCells));
    expect(CARD_LAYOUT_WIDTH_PX).toBe(limit);

    sizeListSkeletons(limit - 1);
    render(SecretPage, { projectId: 'project-1' });
    expect(skeletonCardHeights()).toEqual(Array(5).fill('108px'));
    cleanup();

    sizeListSkeletons(limit);
    render(SecretPage, { projectId: 'project-1' });
    expect(skeletonCardHeights()).toEqual([]);
  });

  it('offers "New secret" in the empty list, and the secret goes to the project of the page', async () => {
    grant([Permission.LIST_SECRETS, Permission.CREATE_SECRET]);
    const user = userEvent.setup();
    render(SecretPage, { projectId: 'project-1' });

    await user.click(within(await emptyState()).getByRole('button', { name: 'New secret' }));

    expect(await screen.findByRole('dialog', { name: 'Create secret' })).toBeInTheDocument();
    await focusSettled();
    await user.type(screen.getByLabelText('Secret name'), 'TOKEN');
    await user.type(screen.getByLabelText('Value'), 'abc');
    await user.click(screen.getByRole('button', { name: 'Create' }));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({ projectId: 'project-1', name: 'TOKEN', value: 'abc' }),
    );
  });

  it('shows no "New secret" in the empty list to a person who may not create one', async () => {
    grant([Permission.LIST_SECRETS]);
    render(SecretPage, { projectId: 'project-1' });

    expect(within(await emptyState()).queryByRole('button')).not.toBeInTheDocument();
  });

  describe('a list that does not load', () => {
    const secret = { id: 'secret-1', projectId: 'project-1', name: 'TOKEN' };

    it('shows the error with a retry, and not an empty project', async () => {
      grant([Permission.LIST_SECRETS, Permission.CREATE_SECRET]);
      listByProjectId.mockRejectedValue(new Error('raw text'));
      render(SecretPage, { projectId: 'project-1' });

      const alert = await screen.findByRole('alert');
      expect(within(alert).getByText("We couldn't load the secrets")).toBeInTheDocument();
      expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
      expect(screen.queryByText('No secret yet')).not.toBeInTheDocument();
      // The one create button is the one of the header, which has no count.
      expect(screen.getAllByRole('button', { name: 'New secret' })).toHaveLength(1);
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Secrets$/);
    });

    it('keeps the list, its count and "Select all" when a refresh fails', async () => {
      grant([Permission.LIST_SECRETS, Permission.DELETE_SECRET]);
      listByProjectId.mockResolvedValue([secret]);
      render(SecretPage, { projectId: 'project-1' });
      await screen.findByText('TOKEN');
      listByProjectId.mockRejectedValue(new Error('raw text'));

      await getQueryClient().refetchQueries();

      expect(listByProjectId).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByText('TOKEN')).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('1');
      expect(screen.getByRole('button', { name: 'Select all' })).toBeInTheDocument();
    });

    it('has no "Select all" with no list', async () => {
      grant([Permission.LIST_SECRETS, Permission.DELETE_SECRET]);
      listByProjectId.mockRejectedValue(new Error('raw text'));
      render(SecretPage, { projectId: 'project-1' });

      await screen.findByRole('alert');

      expect(screen.queryByRole('button', { name: 'Select all' })).not.toBeInTheDocument();
    });

    it('puts the error in the column of the page, as the triggers do', async () => {
      grant([Permission.LIST_SECRETS]);
      listByProjectId.mockRejectedValue(new Error('raw text'));
      render(SecretPage, { projectId: 'project-1' });

      const alert = await screen.findByRole('alert');

      expect(alert.parentElement).toHaveAttribute('data-tour', 'secrets');
    });

    it('gives the reason of a refused call, with the retry', async () => {
      grant([Permission.LIST_SECRETS]);
      const error = new ScyllaError('nope', { code: 'PERMISSION_DENIED' });
      listByProjectId.mockRejectedValue(error);
      render(SecretPage, { projectId: 'project-1' });

      const alert = await screen.findByRole('alert');
      expect(within(alert).getByText(error.userMessage())).toBeInTheDocument();
      expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    });

    it('keeps the error in place while "Try again" runs, also when it fails, then shows the list', async () => {
      grant([Permission.LIST_SECRETS]);
      listByProjectId.mockRejectedValue(new Error('raw text'));
      const user = userEvent.setup();
      render(SecretPage, { projectId: 'project-1' });
      const alert = await screen.findByRole('alert');
      const retry = within(alert).getByRole('button', { name: 'Try again' });
      let settle!: { resolve: (value: unknown) => void; reject: (error: Error) => void };
      const hold = () =>
        listByProjectId.mockReturnValueOnce(
          new Promise((resolve, reject) => (settle = { resolve, reject })),
        );

      hold();
      await user.click(retry);
      expect(screen.getByRole('alert')).toBe(alert);
      expect(retry).toHaveAttribute('aria-disabled', 'true');
      expect(screen.queryByRole('status', { name: 'Loading…' })).not.toBeInTheDocument();

      settle.reject(new Error('raw text'));
      await waitFor(() => expect(retry).not.toHaveAttribute('aria-disabled'));
      expect(screen.getByRole('alert')).toBe(alert);

      hold();
      await user.click(retry);
      vi.mocked(Element.prototype.animate).mockClear();
      settle.resolve([secret]);
      const name = await screen.findByText('TOKEN');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(entersWith(name)).toBe(true);
    });
  });
});

describe('the selection of the secrets', () => {
  const secret = (projectId: string, name: string) => ({
    id: `${projectId}-${name}`,
    projectId,
    name,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
  const select = async (name: string) =>
    userEvent.click(
      (await screen.findByText(name)).closest<HTMLElement>('[data-part="data-table-row"]')!,
    );
  const clear = () => screen.queryByRole('button', { name: 'Clear' });
  const bulkDelete = () => screen.queryByRole('button', { name: 'Delete' });

  beforeEach(() => {
    permissionsStore.setState({
      permissions: {
        scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
      },
    });
    listByProjectId.mockImplementation(projectId =>
      Promise.resolve([
        secret(projectId as string, 'TOKEN'),
        secret(projectId as string, 'PASSWORD'),
        secret(projectId as string, 'KEY'),
      ]),
    );
  });

  it('ends with the project: another project has nothing to delete, and neither has the way back', async () => {
    const first = render(SecretPage, { projectId: 'project-1' });
    await select('TOKEN');
    expect(clear()).toBeInTheDocument();
    first.unmount();

    const second = render(SecretPage, { projectId: 'project-2' });
    await screen.findByText('TOKEN');
    expect(clear()).not.toBeInTheDocument();
    expect(bulkDelete()).not.toBeInTheDocument();
    second.unmount();

    render(SecretPage, { projectId: 'project-1' });
    await screen.findByText('TOKEN');
    expect(clear()).not.toBeInTheDocument();
  });

  it('loses the secret that a refresh takes away, and deletes only the others', async () => {
    render(SecretPage, { projectId: 'project-1' });
    await select('TOKEN');
    await select('KEY');
    listByProjectId.mockResolvedValue([secret('project-1', 'PASSWORD'), secret('project-1', 'KEY')]);

    await getQueryClient().refetchQueries();
    await waitFor(() => expect(screen.queryByText('TOKEN')).not.toBeInTheDocument());

    await userEvent.click(bulkDelete()!);
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete 1 secret?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(deleteById).toHaveBeenCalledWith('project-1-KEY'));
    expect(deleteById).toHaveBeenCalledOnce();
  });

  it('ends with a bulk delete that the server refuses in part, and the message counts both', async () => {
    let left = ['TOKEN', 'PASSWORD', 'KEY'];
    listByProjectId.mockImplementation(() =>
      Promise.resolve(left.map(name => secret('project-1', name))),
    );
    deleteById.mockImplementation(id => {
      if (id === 'project-1-KEY') return Promise.reject(new Error('refused'));
      left = left.filter(name => id !== `project-1-${name}`);
      return Promise.resolve();
    });
    render(SecretPage, { projectId: 'project-1' });
    await screen.findByText('TOKEN');
    await userEvent.click(screen.getByRole('button', { name: 'Select all' }));

    await userEvent.click(bulkDelete()!);
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete 3 secrets?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() =>
      expect(toast.warning).toHaveBeenCalledWith('2 items deleted, 1 not deleted', {
        description: 'Something went wrong. Try again in a moment.',
      }),
    );
    await waitFor(() => expect(screen.queryByText('TOKEN')).not.toBeInTheDocument());
    expect(screen.getByText('KEY')).toBeInTheDocument();
    expect(selectionStore.getState().selectedIds.secrets).toEqual([]);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('reads the list again after a bulk delete that the server refuses whole', async () => {
    deleteById.mockRejectedValue(new Error('conflict'));
    render(SecretPage, { projectId: 'project-1' });
    await screen.findByText('TOKEN');
    await userEvent.click(screen.getByRole('button', { name: 'Select all' }));
    // Another person deleted TOKEN: the list on the screen does not know it.
    listByProjectId.mockResolvedValue([secret('project-1', 'PASSWORD'), secret('project-1', 'KEY')]);

    await userEvent.click(bulkDelete()!);
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete 3 secrets?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.queryByText('TOKEN')).not.toBeInTheDocument());
    expect(screen.getByText('KEY')).toBeInTheDocument();
  });

  it('stays while a refresh runs, and when the refresh fails', async () => {
    render(SecretPage, { projectId: 'project-1' });
    await select('TOKEN');
    let fail!: (error: Error) => void;
    listByProjectId.mockReturnValue(new Promise((_, reject) => (fail = reject)));

    const refresh = getQueryClient().refetchQueries();
    await waitFor(() => expect(listByProjectId).toHaveBeenCalledTimes(2));
    expect(clear()).toBeInTheDocument();
    fail(new Error('down'));
    await refresh;

    expect(clear()).toBeInTheDocument();
    expect(selectionStore.getState().selectedIds.secrets).toEqual(['project-1-TOKEN']);
  });
});

describe('the end of the list', () => {
  const secret = { id: 's-1', projectId: 'project-1', name: 'TOKEN', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' };

  it('opens the form of a new secret, except while a secret is selected', async () => {
    grant([Permission.LIST_SECRETS, Permission.CREATE_SECRET]);
    listByProjectId.mockResolvedValue([secret]);
    render(SecretPage, { projectId: 'project-1' });
    await expectAddRow('New secret');

    selectionStore.setState({ selectedIds: { secrets: ['s-1'] } });
    await expectAddRow(null);
    selectionStore.setState({ selectedIds: {} });
    await expectAddRow('New secret');

    await userEvent.click(addRow()!);
    expect(await screen.findByRole('dialog', { name: 'Create secret' })).toBeInTheDocument();
  });

  it('is not there for a person who may not create a secret, nor in an empty list', async () => {
    grant([Permission.LIST_SECRETS]);
    listByProjectId.mockResolvedValue([secret]);
    const { unmount } = render(SecretPage, { projectId: 'project-1' });
    await screen.findByText('TOKEN');
    expect(addRow()).toBeNull();
    unmount();

    getQueryClient().clear();
    listByProjectId.mockResolvedValue([]);
    contextStore.setState({ workspace: { id: 'ws-1', name: 'Acme', slug: 'acme' } });
    render(SecretPage, { projectId: 'project-1' });
    expect(await emptyState()).toHaveTextContent('Ask an admin of Acme.');
    expect(addRow()).toBeNull();
  });
});
