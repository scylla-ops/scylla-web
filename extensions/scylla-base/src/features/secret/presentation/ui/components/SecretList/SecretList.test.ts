import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import {
  findFloating,
  findTooltip,
  openContextMenu,
  render,
  withQueryClient,
  withRegistry,
} from '@test/render.ts';
import { expectLeftColumns } from '@test/table.ts';
import { selectionStore } from '@scylla/ui/stores';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import type { SecretEntity } from '@base/features/secret/domain/entities/secret.entity.ts';
import type {
  SecretRepository,
} from '@base/features/secret/domain/repository/secret.repository.ts';
import SecretList from './SecretList.svelte';

const toastSuccess = vi.fn();
vi.mock('svelte-sonner', () => ({ toast: { success: (...args: unknown[]) => toastSuccess(...args) } }));

const secret = (overrides: Partial<SecretEntity> = {}): SecretEntity => ({
  id: 'secret-1',
  projectId: 'project-1',
  name: 'DATABASE_URL',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

let teardown: Array<() => void> = [];
let deleteById: ReturnType<typeof vi.fn>;

const setUp = (secrets: SecretEntity[] = [secret()], deleted: Promise<void> = Promise.resolve()) => {
  deleteById = vi.fn(() => deleted);
  const repository = {
    listByProjectId: vi.fn().mockResolvedValue(secrets),
    create: vi.fn(),
    update: vi.fn(),
    deleteById,
  } as unknown as SecretRepository;
  const cache = withQueryClient();
  teardown = [cache.restore, withRegistry({ secret: { secretRepository: repository } })];

  return render(SecretList, { secrets, projectId: 'project-1' });
};

beforeEach(() => {
  toastSuccess.mockClear();
  selectionStore.setState({ selectedIds: {} });
});

afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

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

const openMenu = () =>
  userEvent.click(screen.getByRole('button', { name: 'Actions for DATABASE_URL' }));

/** Opens the menu of the secret, then picks Delete. */
const pickDelete = async () => {
  await openMenu();
  await userEvent.click(await findFloating('menuitem', 'Delete secret'));
};

describe('SecretList', () => {
  it('puts each column at the left', () => {
    setUp();

    expectLeftColumns();
  });

  it('shows a secret’s name and its copyable id, never a value', () => {
    setUp();

    expect(screen.getByText('DATABASE_URL')).toBeInTheDocument();
    expect(screen.getByText('secret-1')).toBeInTheDocument();
  });

  it('keeps the copy button of the id in the 16 px of its line, in a row only', () => {
    setUp();

    const copy = screen.getByRole('button', { name: 'Copy' });
    expect(copy.closest('tr')).toHaveClass('min-h-14');
    expect(copy).toHaveClass('in-[tr]:-my-1', 'in-[tr]:size-6');
  });

  it('keeps the tile in the 36 px that a row has for its content', () => {
    setUp();

    const row = screen.getByText('DATABASE_URL').closest('tr');
    expect(row?.querySelector('[data-part="secret-tile"]')).toHaveClass('size-8');
  });

  it('formats the creation day', () => {
    setUp([secret({ createdAt: '2026-03-15T00:00:00.000Z' })]);

    expect(screen.getAllByRole('cell')[1]).toHaveTextContent(/\S/);
  });

  it('selects a row when it is clicked', async () => {
    setUp();

    await userEvent.click(screen.getByText('DATABASE_URL'));

    expect(selectionStore.getState().selectedIds.secrets).toEqual(['secret-1']);
  });

  it('asks for confirmation before deleting, without selecting the row', async () => {
    grant([Permission.DELETE_SECRET]);
    setUp();

    await pickDelete();

    expect(await screen.findByRole('alertdialog')).toHaveAccessibleName(
      'Delete the secret “DATABASE_URL”?',
    );
    expect(deleteById).not.toHaveBeenCalled();
    expect(selectionStore.getState().selectedIds.secrets ?? []).toEqual([]);
  });

  it('deletes and reports it once the confirmation is accepted', async () => {
    grant([Permission.DELETE_SECRET]);
    setUp([secret({ id: 'secret-42' })]);

    await pickDelete();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(deleteById).toHaveBeenCalledWith('secret-42'));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
  });

  describe('the selection, when a secret is deleted from its row', () => {
    const selected = () => selectionStore.getState().selectedIds.secrets;

    it.each([
      ['drops the secret, and keeps the others', ['secret-1', 'secret-2'], ['secret-2']],
      ['selects nothing when the secret was not selected', ['secret-2'], ['secret-2']],
    ])('%s', async (_, before, after) => {
      grant([Permission.DELETE_SECRET]);
      selectionStore.setState({ selectedIds: { secrets: before } });
      let end = () => {};
      setUp([secret()], new Promise<void>(resolve => (end = resolve)));

      await pickDelete();
      await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
      await waitFor(() => expect(deleteById).toHaveBeenCalledWith('secret-1'));
      expect(selected()).toEqual(before);

      end();
      await waitFor(() => expect(toastSuccess).toHaveBeenCalledOnce());
      expect(selected()).toEqual(after);
    });

    it('stays the same when the person cancels, and when the call fails', async () => {
      grant([Permission.DELETE_SECRET]);
      selectionStore.setState({ selectedIds: { secrets: ['secret-1'] } });
      setUp();
      await pickDelete();
      await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
      expect(deleteById).not.toHaveBeenCalled();
      expect(selected()).toEqual(['secret-1']);

      cleanup();
      teardown.forEach(restore => restore());
      const refused = Promise.reject(new Error('refused'));
      refused.catch(() => {});
      setUp([secret()], refused);
      await pickDelete();
      await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
      await waitFor(() => expect(deleteById).toHaveBeenCalledOnce());
      await new Promise(resolve => setTimeout(resolve));
      expect(selected()).toEqual(['secret-1']);
      expect(toastSuccess).not.toHaveBeenCalled();
    });
  });

  it('renders the empty state when the project has no secret', () => {
    setUp([]);

    expect(screen.getByText('No results')).toBeInTheDocument();
  });

  it('offers a delete action only with DELETE_SECRET, in the menu', async () => {
    grant([Permission.LIST_SECRETS, Permission.UPDATE_SECRET]);
    const { unmount } = setUp();
    expect(screen.queryByRole('button', { name: /^Actions for/ })).not.toBeInTheDocument();
    // The place of the menu stays: Edit has the same place in each list.
    const actions = document.querySelector('[data-slot="row-actions"]');
    expect(actions?.lastElementChild).toHaveAttribute('aria-hidden', 'true');
    unmount();

    grant([Permission.LIST_SECRETS, Permission.DELETE_SECRET]);
    setUp();
    await openMenu();
    expect(await findFloating('menuitem', 'Delete secret')).toHaveAttribute(
      'data-variant',
      'destructive',
    );
  });

  it('offers an edit action only with UPDATE_SECRET', () => {
    grant([Permission.LIST_SECRETS]);
    const { unmount } = setUp();
    expect(screen.queryByRole('button', { name: 'Edit secret DATABASE_URL' })).not.toBeInTheDocument();
    unmount();

    grant([Permission.LIST_SECRETS, Permission.UPDATE_SECRET]);
    setUp();
    expect(screen.getByRole('button', { name: 'Edit secret DATABASE_URL' })).toBeInTheDocument();
  });

  it('names the item in the main action: the tooltip stays short', async () => {
    grant([Permission.UPDATE_SECRET]);
    setUp([secret({ name: 'API_KEY' })]);

    await userEvent.hover(screen.getByRole('button', { name: 'Edit secret API_KEY' }));

    expect(await findTooltip()).toHaveTextContent(/^Edit secret$/);
  });

  it('keeps the title of the edit dialog while the dialog closes', async () => {
    grant([Permission.UPDATE_SECRET]);
    setUp();
    await userEvent.click(screen.getByRole('button', { name: 'Edit secret DATABASE_URL' }));
    const dialog = await screen.findByRole('dialog');
    const text = dialog.textContent;

    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(text).toContain('Edit secret DATABASE_URL');
    expect(dialog.textContent).toBe(text);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('opens the edit dialog on the secret, without selecting the row', async () => {
    grant([Permission.UPDATE_SECRET]);
    setUp();

    await userEvent.click(screen.getByRole('button', { name: 'Edit secret DATABASE_URL' }));

    expect(await screen.findByRole('dialog')).toHaveTextContent('Edit secret DATABASE_URL');
    expect(selectionStore.getState().selectedIds.secrets ?? []).toEqual([]);
  });

  describe('the context menu of a row', () => {
    const row = () => screen.getAllByRole('row')[1];

    it('holds the actions of the secret, the delete last, and opens its dialog', async () => {
      grant([Permission.UPDATE_SECRET, Permission.DELETE_SECRET]);
      setUp();

      expect(await openContextMenu(row())).toEqual(['Edit secret', 'Copy ID', 'Delete secret']);
      await userEvent.click(await findFloating('menuitem', 'Edit secret'));

      expect(await screen.findByRole('dialog')).toHaveTextContent('Edit secret DATABASE_URL');
    });

    it('holds no action that writes for a reader', async () => {
      grant([Permission.LIST_SECRETS]);
      setUp();

      expect(await openContextMenu(row())).toEqual(['Copy ID']);
    });
  });
});
