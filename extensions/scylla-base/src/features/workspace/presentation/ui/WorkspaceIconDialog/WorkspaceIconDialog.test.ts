import { describe, it, expect, afterEach } from 'vitest';
import { screen } from '@testing-library/svelte';
import { render, withQueryClient } from '@test/render.ts';
import WorkspaceIconDialog from './WorkspaceIconDialog.svelte';

let teardown: Array<() => void> = [];

afterEach(() => teardown.forEach(restore => restore()));

describe('WorkspaceIconDialog', () => {
  it('keeps the height of its tallest tab: the content is not taller than the card', async () => {
    teardown = [withQueryClient().restore];
    render(WorkspaceIconDialog, {
      open: true,
      onOpenChange: () => {},
      workspace: { id: 'ws-1', name: 'acme', slug: 'acme' },
    });

    const dialog = await screen.findByRole('dialog', { name: 'Workspace icon' });
    // 606 px at 1280 x 900, with the description: 38 rem (608 px).
    expect(dialog.style.getPropertyValue('--dialog-stable')).toContain('38rem');
  });
});
