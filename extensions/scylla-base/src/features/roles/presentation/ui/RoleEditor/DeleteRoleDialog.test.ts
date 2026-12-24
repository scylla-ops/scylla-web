import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { expectNoLayoutShift } from '@test/layout.ts';
import { findFloating, focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { RoleEntity } from '../../../domain/entities/role.entity.ts';
import DeleteRoleDialog from './DeleteRoleDialog.svelte';

const role = (key: string, name: string, level = 'workspace'): RoleEntity =>
  ({
    key,
    name,
    description: '',
    level,
    holder: 'people',
    grantName: `grant-${key}`,
    builtin: false,
    fullControl: false,
    permissions: [],
    holderCount: 2,
  }) as RoleEntity;

const doomed = role('doomed', 'Doomed');

const answer = (names: string[], total = names.length) => ({
  holders: names.map(displayName => ({ actorId: `id-${displayName}`, displayName })),
  total,
});

let remove: ReturnType<typeof vi.fn>;
let holders: ReturnType<typeof vi.fn>;
let list: ReturnType<typeof vi.fn>;
let teardown: Array<() => void> = [];

beforeEach(() => {
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
  remove = vi.fn().mockResolvedValue(undefined);
  holders = vi.fn().mockResolvedValue(answer([]));
  list = vi
    .fn()
    .mockResolvedValue([
      doomed,
      role('qa', 'Quality'),
      role('ops', 'Operations'),
      role('other', 'Other level', 'project'),
    ]);
  const cache = withQueryClient();
  const restore = withRegistry({
    roles: {
      roleRepository: {
        list,
        holders,
        remove,
      },
    },
  });
  teardown = [cache.restore, restore];
});

afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

describe('DeleteRoleDialog', () => {
  it('marks its Cancel as a control that closes the dialog', async () => {
    render(DeleteRoleDialog, {
      role: doomed,
      workspaceId: 'w-1',
      open: true,
      onOpenChange: vi.fn(),
      onDeleted: vi.fn(),
    });

    expect(await screen.findByRole('button', { name: 'Cancel' })).toHaveAttribute(
      'data-dialog-dismiss',
    );
  });

  it('puts its buttons in the shared footer of a dialog', async () => {
    render(DeleteRoleDialog, {
      role: doomed,
      workspaceId: 'w-1',
      open: true,
      onOpenChange: vi.fn(),
      onDeleted: vi.fn(),
    });

    const cancel = await screen.findByRole('button', { name: 'Cancel' });
    expect(cancel.closest('[data-slot=dialog-footer]')).not.toBeNull();
  });

  it('finds the role that takes the holders, and refuses to delete before that', async () => {
    render(DeleteRoleDialog, {
      role: doomed,
      workspaceId: 'w-1',
      open: true,
      onOpenChange: vi.fn(),
      onDeleted: vi.fn(),
    });
    await focusSettled();
    const confirm = screen.getByRole('button', { name: 'Move holders and delete' });
    await userEvent.click(confirm);
    expect(screen.getByText('Choose a role.')).toBeInTheDocument();
    expect(remove).not.toHaveBeenCalled();

    await userEvent.type(screen.getByRole('combobox'), 'qual');
    await findFloating('option', 'Quality');
    expect(screen.queryAllByRole('option', { hidden: true })).toHaveLength(1);
    await userEvent.keyboard('{Enter}');

    await userEvent.click(confirm);
    await vi.waitFor(() => expect(remove).toHaveBeenCalledWith('doomed', 'grant-qa'));
  });

  it('says that the roles did not load, not that none can take the holders', async () => {
    list.mockRejectedValueOnce(new ScyllaError('boom', { code: 'INTERNAL' }));
    render(DeleteRoleDialog, {
      role: doomed,
      workspaceId: 'w-1',
      open: true,
      onOpenChange: vi.fn(),
      onDeleted: vi.fn(),
    });

    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load the roles");
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Move holders and delete' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('combobox')).toBeInTheDocument();
  });

  const open = (doomedRole: RoleEntity) =>
    render(DeleteRoleDialog, {
      role: doomedRole,
      workspaceId: 'w-1',
      open: true,
      onOpenChange: vi.fn(),
      onDeleted: vi.fn(),
    });
  const namesBox = () => document.querySelector<HTMLElement>('[data-part="holder-names"]');

  it('keeps the box of the names of the holders when they arrive', async () => {
    let arrive: (value: unknown) => void = () => undefined;
    holders.mockReturnValue(new Promise(resolve => (arrive = resolve)));
    open(doomed);

    await screen.findByRole('dialog');
    const box = namesBox()!;
    expect(within(box).getByRole('status', { name: 'Loading…' })).toBeInTheDocument();
    expect(box).toHaveClass('h-5.5');

    await expectNoLayoutShift(
      async () => {
        arrive(answer(['Lina', 'Omar']));
        await screen.findByText('Omar');
      },
      box,
      { checkContent: false },
    );
    expect(box).toContainElement(screen.getByText('Lina'));
    expect(within(box).queryByRole('status')).not.toBeInTheDocument();
  });

  it('reserves the rows that the count gives, and shows the names that fit, then "+N more"', async () => {
    const all = ['Ada', 'Grace', 'Alan', 'Katherine', 'Barbara', 'Margaret'];
    const cases = [
      { count: 1, box: 'h-5.5', chips: ['Ada'] },
      { count: 2, box: 'h-5.5', chips: ['Ada', 'Grace'] },
      { count: 3, box: 'h-13', chips: ['Ada', 'Grace', 'Alan'] },
      { count: 4, box: 'h-13', chips: ['Ada', 'Grace', 'Alan', 'Katherine'] },
      { count: 5, box: 'h-13', chips: ['Ada', 'Grace', 'Alan', '+2 more'] },
      // The server sends at most 100 grants: the others count too.
      { count: 120, box: 'h-13', chips: ['Ada', 'Grace', 'Alan', '+117 more'] },
    ];
    for (const { count, box, chips } of cases) {
      const cache = withQueryClient();
      holders.mockResolvedValue(answer(all.slice(0, count), count));
      const { unmount } = open({ ...doomed, holderCount: count });
      const list = await screen.findByRole('list', { name: 'Holders' });

      expect(namesBox()).toHaveClass(box);
      expect(namesBox()!.className).not.toMatch(/overflow-(\w-)?(auto|scroll)/);
      const items = within(list).getAllByRole('listitem');
      expect(items.map(item => item.textContent)).toEqual(chips);
      // A name that is cut keeps its text in the title.
      const name = within(items[0]).getByText('Ada');
      expect(name).toHaveClass('truncate');
      expect(name).toHaveAttribute('data-hint', 'Ada');
      unmount();
      cache.restore();
    }
  });

  it('clips the names when the count is older than the list', async () => {
    holders.mockResolvedValue(answer(['Ada', 'Grace', 'Alan', 'Katherine']));
    open(doomed);

    // The count says two holders: one row. The second row must not go over the label below.
    expect(await screen.findByText('Katherine')).toBeInTheDocument();
    expect(namesBox()).toHaveClass('h-5.5', 'overflow-hidden');
  });

  it('says in the same box that the names cannot load', async () => {
    holders.mockRejectedValue(new ScyllaError('no', { code: 'PERMISSION_DENIED' }));
    open(doomed);

    const text = await screen.findByText("We couldn't load the names.");
    expect(namesBox()).toHaveClass('h-5.5');
    expect(namesBox()).toContainElement(text);
  });

  it('has no box of names for a role with no holder', async () => {
    open({ ...doomed, holderCount: 0 });
    await screen.findByRole('button', { name: 'Delete' });
    expect(namesBox()).toBeNull();
  });

  describe('sends one delete', () => {
    const openEmpty = async () => {
      const onDeleted = vi.fn();
      const onOpenChange = vi.fn();
      render(DeleteRoleDialog, {
        role: { ...doomed, holderCount: 0 },
        workspaceId: 'w-1',
        open: true,
        onOpenChange,
        onDeleted,
      });
      await focusSettled();
      const confirm = screen.getByRole('button', { name: 'Delete' });
      return { confirm, onDeleted, onOpenChange };
    };

    it('for two clicks in the same task', async () => {
      const { confirm, onDeleted } = await openEmpty();

      void fireEvent.click(confirm);
      void fireEvent.click(confirm);

      await vi.waitFor(() => expect(onDeleted).toHaveBeenCalled());
      expect(remove).toHaveBeenCalledOnce();
      expect(onDeleted).toHaveBeenCalledOnce();
    });

    it('for a held Enter', async () => {
      const { confirm, onDeleted } = await openEmpty();

      confirm.focus();
      await userEvent.keyboard('{Enter>3/}');

      await vi.waitFor(() => expect(onDeleted).toHaveBeenCalled());
      expect(remove).toHaveBeenCalledOnce();
    });

    it('and keeps its buttons off after the success, until the page goes', async () => {
      const { confirm, onDeleted, onOpenChange } = await openEmpty();

      await userEvent.click(confirm);
      await vi.waitFor(() => expect(onDeleted).toHaveBeenCalled());

      expect(confirm).toHaveAttribute('aria-disabled', 'true');
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
      await fireEvent.click(confirm);
      await userEvent.keyboard('{Escape}');
      expect(remove).toHaveBeenCalledOnce();
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('and lets a new try after a refusal', async () => {
      remove.mockRejectedValueOnce(new ScyllaError('no', { code: 'PERMISSION_DENIED' }));
      const { confirm, onDeleted } = await openEmpty();

      await userEvent.click(confirm);
      await vi.waitFor(() => expect(confirm).toBeEnabled());
      expect(onDeleted).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();

      await userEvent.click(confirm);
      await vi.waitFor(() => expect(onDeleted).toHaveBeenCalledOnce());
      expect(remove).toHaveBeenCalledTimes(2);
    });
  });
});
