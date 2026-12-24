import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { expectNoLayoutShift } from '@test/layout.ts';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { UserEntity } from '@base/features/user/domain/entities/user.entity.ts';
import InstanceRolesDialog from './InstanceRolesDialog.svelte';

const auditor = {
  key: 'auditor',
  name: 'Auditor',
  description: 'Reads the activity of the instance.',
  level: 'platform',
  holder: 'people',
  grantName: 'auditor',
  builtin: false,
  fullControl: false,
  permissions: [],
  holderCount: 0,
};

const user: UserEntity = {
  id: 'u-1',
  username: 'lina',
  displayName: 'Lina',
  isActive: true,
  updatedAt: '2026-12-01T10:00:00Z',
};

let cache: ReturnType<typeof withQueryClient>;
let restoreRegistry: () => void;
let list: ReturnType<typeof vi.fn>;

beforeEach(() => {
  cache = withQueryClient();
  list = vi.fn().mockResolvedValue([auditor]);
  restoreRegistry = withRegistry({
    roles: { roleRepository: { list } },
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

const summaryBox = () =>
  document.querySelector<HTMLElement>('[data-part="instance-roles-summary"]')!;

describe('InstanceRolesDialog', () => {
  it('puts Cancel and Save in the shared footer of a dialog of the default size', async () => {
    render(InstanceRolesDialog, { open: true, user, onClose: vi.fn() });
    await screen.findByRole('checkbox', { name: 'Auditor' });

    const footer = screen
      .getByRole('button', { name: 'Cancel' })
      .closest('[data-slot=dialog-footer]');
    expect(footer).toContainElement(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('dialog')).toHaveAttribute('data-size', 'lg');
  });

  it('keeps the name and the ticks while the dialog closes, and starts again at the next opening', async () => {
    const { rerender } = render(InstanceRolesDialog, { open: true, user, onClose: vi.fn() });
    const dialog = screen.getByRole('dialog');
    const auditorBox = await screen.findByRole('checkbox', { name: 'Auditor' });
    await userEvent.click(auditorBox);
    const text = dialog.textContent;
    expect(text).toContain('Lina');
    expect(auditorBox).toBeChecked();

    await rerender({ open: false });

    expect(dialog.textContent).toBe(text);
    expect(auditorBox).toBeChecked();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await rerender({ open: true });
    expect(await screen.findByRole('checkbox', { name: 'Auditor' })).not.toBeChecked();
  });

  it('waits in the box of the roles, and keeps this box when the roles arrive', async () => {
    let arrive: (roles: unknown[]) => void = () => undefined;
    list.mockReturnValue(new Promise(resolve => (arrive = resolve)));
    render(InstanceRolesDialog, { open: true, user, onClose: vi.fn() });

    const status = await screen.findByRole('status', { name: 'Loading…' });
    const box = document.querySelector<HTMLElement>('[data-part="instance-roles"]')!;
    expect(box).toHaveClass('h-46', 'sm:h-37', 'overflow-y-auto');
    // The roles that the person holds are not known yet: no text says that there is none.
    expect(summaryBox()).toHaveTextContent('');
    expect(summaryBox().querySelector('[data-slot=skeleton]')).not.toBeNull();
    expect(box).toContainElement(status);

    await expectNoLayoutShift(
      async () => {
        arrive([auditor]);
        await screen.findByRole('checkbox', { name: 'Auditor' });
      },
      box,
      { checkContent: false },
    );
    expect(box).toContainElement(screen.getByRole('checkbox', { name: 'Auditor' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('says that the roles cannot load, and tries again', async () => {
    list.mockRejectedValueOnce(new ScyllaError('down', { code: 'PERMISSION_DENIED' }));
    render(InstanceRolesDialog, { open: true, user, onClose: vi.fn() });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("We couldn't load the roles");
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(summaryBox()).toBeEmptyDOMElement();

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('checkbox', { name: 'Auditor' })).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('keeps the room of what a save does, when a tick changes the text', async () => {
    render(InstanceRolesDialog, { open: true, user, onClose: vi.fn() });
    const box = await screen.findByRole('checkbox', { name: 'Auditor' });
    const summary = screen.getByText(/has no instance role/);
    expect(summaryBox()).toHaveClass('min-h-12', 'sm:min-h-8');
    expect(summaryBox()).toContainElement(summary);
    // A text with more lines than the room shows whole: the dialog grows.
    expect(summary.className).not.toMatch(/line-clamp|truncate/);

    await expectNoLayoutShift(() => userEvent.click(box), summary, { checkContent: false });

    expect(summary).toHaveTextContent('Lina gets these roles on the whole server: Auditor.');
  });
});
