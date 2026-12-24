import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/svelte';
import { getQueryClient } from '@scylla/core-sdk';
import { contextStore } from '@platform/context';
import { withQueryClient, withRegistry } from '@test/render.ts';
import type { Blueprint } from '../blueprint.state.svelte.ts';
import { createEditorLibrary } from '../editor-library.state.svelte.ts';

let list: ReturnType<typeof vi.fn>;
let teardown: Array<() => void> = [];

const withLibrary = async (
  body: (library: ReturnType<typeof createEditorLibrary>) => Promise<void> | void,
) => {
  let library!: ReturnType<typeof createEditorLibrary>;
  const cleanup = $effect.root(() => {
    library = createEditorLibrary({} as Blueprint);
  });
  try {
    await body(library);
  } finally {
    cleanup();
  }
};

beforeEach(() => {
  contextStore.setState({ workspace: { id: 'ws-1', name: 'Acme', slug: 'acme' } });
  list = vi.fn();
  teardown = [
    withQueryClient().restore,
    withRegistry({
      pipeline: { fragmentRepository: { list } },
      user: { userRepository: { me: vi.fn().mockResolvedValue({ id: 'u-1' }) } },
    }),
  ];
});
afterEach(() => teardown.forEach(restore => restore()));

describe('the library of the editor', () => {
  it('tells a library that loads from an empty one', async () => {
    let arrive: (value: unknown) => void = () => undefined;
    list.mockReturnValue(new Promise(resolve => (arrive = resolve)));

    await withLibrary(async library => {
      expect(library.loading).toBe(true);
      expect(library.failure).toBeUndefined();

      arrive([]);

      await waitFor(() => expect(library.loading).toBe(false));
      expect(library.failure).toBeUndefined();
    });
  });

  it('gives the failure of a first load, with a retry, and none for a failed refresh', async () => {
    list.mockRejectedValue(new Error('raw text'));

    await withLibrary(async library => {
      await waitFor(() => expect(library.failure).toBeDefined());
      expect(library.failure?.title).toBe('The library could not be loaded.');
      expect(library.loading).toBe(false);

      list.mockResolvedValue([{ id: 'f1' }]);
      library.failure?.onRetry?.();
      await waitFor(() => expect(library.fragments).toHaveLength(1));
      expect(library.failure).toBeUndefined();

      list.mockRejectedValue(new Error('raw text'));
      await getQueryClient().refetchQueries();
      expect(library.failure).toBeUndefined();
      expect(library.fragments).toHaveLength(1);
    });
  });
});
