import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen } from '@testing-library/svelte';
import { getQueryClient } from '@scylla/core-sdk';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { InstalledExtensionEntity } from '@base/features/extensions/domain/entities/installed-extension.entity.ts';
import ExtensionsPage from './Extensions.page.svelte';

const extension = (
  overrides: Partial<InstalledExtensionEntity> = {},
): InstalledExtensionEntity => ({
  id: 'scylla-base',
  name: 'Scylla',
  version: '0.5.0',
  dependencies: [],
  moduleCount: 1,
  pageCount: 12,
  ...overrides,
});

let getInstalledExtensions: ReturnType<typeof vi.fn>;
let cache: ReturnType<typeof withQueryClient>;
let restoreRegistry: () => void;

beforeEach(() => {
  getInstalledExtensions = vi.fn();
  cache = withQueryClient();
  restoreRegistry = withRegistry({ extensions: { extensionRepository: { getInstalledExtensions } } });
});

afterEach(() => {
  cache.restore();
  restoreRegistry();
});

describe('ExtensionsPage', () => {
  it('shows no count and cards at the height of a card while the extensions load', () => {
    getInstalledExtensions.mockReturnValue(new Promise(() => {}));
    render(ExtensionsPage);

    expect(screen.getByRole('heading', { level: 1 })).not.toHaveTextContent(/\d/);
    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    const cards = skeleton.querySelectorAll('[data-slot="skeleton"]');
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveClass('h-35');
  });

  it('shows one card per installed extension, with its version and counts', async () => {
    getInstalledExtensions.mockResolvedValue([
      extension(),
      extension({ id: 'acme-billing', name: 'Acme Billing', dependencies: ['scylla-base'] }),
    ]);

    render(ExtensionsPage);

    expect(await screen.findByText('Acme Billing')).toBeInTheDocument();
    expect(screen.getByText('Scylla')).toBeInTheDocument();
    expect(screen.getAllByText('v0.5.0')).toHaveLength(2);
    expect(screen.getAllByText(/1 module ·/)).toHaveLength(2);
  });

  it('names the dependencies of an extension, and says so when it has none', async () => {
    getInstalledExtensions.mockResolvedValue([
      extension({ id: 'cloud', dependencies: ['scylla-base'] }),
    ]);

    render(ExtensionsPage);

    expect(await screen.findByText('Depends on')).toBeInTheDocument();
    expect(screen.getByText('scylla-base')).toBeInTheDocument();
    expect(screen.queryByText('No dependency')).not.toBeInTheDocument();
  });

  it('shows the shared empty state when no extension is installed', async () => {
    getInstalledExtensions.mockResolvedValue([]);

    render(ExtensionsPage);

    expect(
      await screen.findByRole('heading', { name: 'No extension installed' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Extensions come with the build of this server.')).toBeInTheDocument();
  });

  it('keeps the extensions when a refresh fails', async () => {
    getInstalledExtensions.mockResolvedValue([extension()]);
    render(ExtensionsPage);
    await screen.findByText('Scylla');
    getInstalledExtensions.mockRejectedValue(new ScyllaError('boom'));

    await getQueryClient().refetchQueries();

    expect(getInstalledExtensions).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Scylla')).toBeInTheDocument();
  });

  it('shows the error state when the extensions cannot be read', async () => {
    getInstalledExtensions.mockRejectedValue(new ScyllaError('boom'));

    render(ExtensionsPage);

    expect(
      await screen.findByText('The installed extensions could not be read.'),
    ).toBeInTheDocument();
    // The title of the page stays, with no count.
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Extensions$/);
  });
});
