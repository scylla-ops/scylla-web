import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { QueryClient } from '@tanstack/query-core';
import { getQueryClient } from '@scylla/core-sdk';
import { withQueryClient, withRegistry } from '@test/render.ts';
import { appQueries } from '../apps.queries.ts';

/** The new tries of the app: 1 s, 2 s and 4 s after each failure. */
const RETRIES = { retry: 3, retryDelay: (index: number) => 1000 * 2 ** index };

let teardown: Array<() => void> = [];
let listAccess: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  listAccess = vi.fn().mockRejectedValue(new Error('no network'));
  const cache = withQueryClient();
  cache.queryClient.setDefaultOptions({ queries: RETRIES });
  teardown = [
    cache.restore,
    withRegistry({
      access: { accessRepository: { listAccess } },
      project: {
        projectRepository: { getByWorkspaceId: vi.fn().mockResolvedValue({ items: [] }) },
      },
    }),
  ];
});

afterEach(() => {
  teardown.forEach(restore => restore());
  vi.useRealTimers();
});

describe('the access of a runner and the roles of an app', () => {
  it.each([
    ['runnerAccess', () => appQueries.runnerAccess('ws-1', ['a-1'], true)],
    ['appRoles', () => appQueries.appRoles('ws-1', 'acme', ['a-1'], true)],
  ])('%s gives its error after the tries of one read, and not after each try of them', async (_, query) => {
    const client: QueryClient = getQueryClient();
    const options = query() as unknown as Parameters<QueryClient['prefetchQuery']>[0];
    void client.prefetchQuery(options);

    // 1 s, 2 s and 4 s between the 4 tries of the read.
    await vi.advanceTimersByTimeAsync(7_100);

    expect(client.getQueryState(options.queryKey)?.status).toBe('error');
    expect(listAccess).toHaveBeenCalledTimes(4);
  });
});
