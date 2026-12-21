import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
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

beforeEach(() => {
  cache = withQueryClient();
  restoreRegistry = withRegistry({
    roles: { roleRepository: { list: vi.fn().mockResolvedValue([auditor]) } },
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

describe('InstanceRolesDialog', () => {
  it('puts Cancel and Save in the shared footer of a dialog of the default size', async () => {
    render(InstanceRolesDialog, { user, onClose: vi.fn() });
    await screen.findByRole('checkbox', { name: 'Auditor' });

    const footer = screen
      .getByRole('button', { name: 'Cancel' })
      .closest('[data-slot=dialog-footer]');
    expect(footer).toContainElement(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('dialog')).toHaveAttribute('data-size', 'lg');
  });
});
