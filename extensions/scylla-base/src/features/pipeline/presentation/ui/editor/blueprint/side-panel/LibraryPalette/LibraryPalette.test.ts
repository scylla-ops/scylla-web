import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { leaves } from '@test/layout.ts';
import { render } from '@test/render.ts';
import type { FragmentEntity } from '@base/features/pipeline/domain/entities/fragment.entity.ts';
import LibraryPalette from './LibraryPalette.svelte';

const fragment: FragmentEntity = {
  id: 'f1',
  workspaceId: 'ws-1',
  name: 'rust-ci',
  description: '',
  tags: [],
  author: { id: 'u-1', name: 'Rem' },
  versions: [
    {
      number: 1,
      nodes: [],
      parameters: [],
      changes: [],
      author: { id: 'u-1', name: 'Rem' },
      publishedAt: '2026-11-01T10:00:00Z',
    },
  ],
  favorite: false,
  usages: [],
};

const base = { workspaceName: 'Acme', onAdd: vi.fn(), loading: false, failure: undefined };

describe('LibraryPalette', () => {
  it('shows the fragments, and says when the library is empty', async () => {
    const { rerender } = render(LibraryPalette, { ...base, fragments: [fragment] });
    expect(screen.getByRole('button', { name: /rust-ci/ })).toBeInTheDocument();

    await rerender({ ...base, fragments: [] });
    expect(screen.getByText(/^The library is empty/)).toBeInTheDocument();
  });

  it('does not say that the library is empty while it loads', () => {
    render(LibraryPalette, { ...base, fragments: [], loading: true });

    expect(screen.getByRole('status', { name: 'Loading…' })).toBeInTheDocument();
    expect(screen.queryByText(/^The library is empty/)).not.toBeInTheDocument();
  });

  it('shows the failure in the list box, the same one during the retry, then the fragments', async () => {
    const onRetry = vi.fn();
    const failure = { message: 'The library could not be loaded.', retrying: false, onRetry };
    const { rerender } = render(LibraryPalette, { ...base, fragments: [], failure });
    const alert = screen.getByRole('alert');
    expect(alert).toHaveAttribute('data-size', 'compact');
    expect(alert).toHaveTextContent('The library could not be loaded.');
    expect(screen.queryByText(/^The library is empty/)).not.toBeInTheDocument();

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
    await rerender({ ...base, fragments: [], failure: { ...failure, retrying: true } });
    expect(screen.getByRole('alert')).toBe(alert);

    await rerender({ ...base, fragments: [fragment], failure: undefined });
    expect(screen.getByRole('button', { name: /rust-ci/ })).toBeInTheDocument();
    expect(leaves(alert)).toBe(true);
  });
});
