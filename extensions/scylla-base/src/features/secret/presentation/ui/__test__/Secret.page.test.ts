import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { getQueryClient } from '@scylla/core-sdk';
import { CARD_LAYOUT_WIDTH_PX, cardLayoutWidthOf } from '@scylla/ui';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { selectionStore } from '@scylla/ui/stores';
import { entersWith, sizeListSkeletons, skeletonCardHeights } from '@test/layout.ts';
import { focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { SecretRepository } from '@base/features/secret/domain/repository/secret.repository.ts';
import SecretPage from '../Secret.page.svelte';
import {
  secretColumns,
  type SecretCells,
} from '../components/SecretList/secret-list.columns.ts';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn() } }));

let teardown: Array<() => void> = [];
let create: ReturnType<typeof vi.fn>;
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
  listByProjectId = vi.fn().mockResolvedValue([]);
  const repository = {
    listByProjectId: (...args: unknown[]) => listByProjectId(...args),
    create,
    update: vi.fn(),
    listPipelinesUsing: vi.fn(),
    deleteById: vi.fn(),
  } as unknown as SecretRepository;
  const cache = withQueryClient();
  teardown = [cache.restore, withRegistry({ secret: { secretRepository: repository } })];
  selectionStore.setState({ selectedIds: {} });
});

afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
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
      expect(within(alert).getByText('Unable to load secrets')).toBeInTheDocument();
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
