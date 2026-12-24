import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { screen } from '@testing-library/svelte';
import { contextStore } from '@platform/context';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import AdminBar from './AdminBar.svelte';

let teardown: Array<() => void> = [];

beforeEach(() => {
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({ workspace: { workspaceRepository: { getMine: () => Promise.resolve([]) } } }),
  ];
  contextStore.setState({ workspace: { id: 'org-1', name: 'Acme', slug: 'acme' } });
});

afterEach(() => {
  teardown.forEach(restore => restore());
});

describe('AdminBar', () => {
  it('names the server that the administration changes', () => {
    render(AdminBar);

    expect(screen.getByText(window.location.host)).toHaveAttribute('data-hint', window.location.host);
  });

  it('shows the server from 1024 px, before the button, 240 px at most with an ellipsis', () => {
    render(AdminBar);
    const host = screen.getByText(window.location.host);
    const text = host.closest('p');

    expect(text).toHaveClass('hidden', 'lg:flex', 'shrink-0', 'max-w-60');
    expect(text).not.toHaveClass('md:flex');
    expect(host).toHaveClass('min-w-0', 'truncate');
    expect(text?.nextElementSibling).toBe(screen.getByRole('link', { name: 'Back to Acme' }));
    expect(screen.getByRole('link', { name: 'Back to Acme' })).toHaveClass('ml-auto');
  });

  it('goes back to the workspace, from a button', () => {
    render(AdminBar);

    expect(screen.getByRole('link', { name: 'Back to Acme' })).toHaveAttribute(
      'href',
      '/acme/dashboard',
    );
  });
});
