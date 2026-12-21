import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { installTestNavigator } from '@test/navigator.ts';
import { render } from '@test/render.ts';
import AppOutsideDialog from '../AppOutsideDialog.svelte';

let navigator: ReturnType<typeof installTestNavigator>;

beforeEach(() => {
  navigator = installTestNavigator({ pathname: '/acme/access/members' });
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
});

afterEach(() => {
  navigator.restore();
  permissionsStore.setState({ permissions: null });
});

describe('AppOutsideDialog', () => {
  it('is a dialog of the width of a message, with Close and its action in the shared footer', () => {
    render(AppOutsideDialog, {
      open: true,
      name: 'deploy-bot',
      workspaceName: 'Acme',
      onClose: vi.fn(),
    });

    const close = screen
      .getAllByRole('button', { name: 'Close' })
      .find(button => button.dataset.variant === 'outline');
    const footer = close?.closest('[data-slot=dialog-footer]');
    expect(footer).toContainElement(screen.getByRole('button', { name: 'New app in Acme' }));
    expect(screen.getByRole('dialog')).toHaveAttribute('data-size', 'md');
  });
});
