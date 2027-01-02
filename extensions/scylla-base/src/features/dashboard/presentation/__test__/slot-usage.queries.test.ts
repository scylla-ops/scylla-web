import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { withQueryClient, withRegistry } from '@test/render.ts';
import { appMutations } from '@base/features/apps';
import { slotUsageQueries } from '../slot-usage.queries.ts';

let queryClient: ReturnType<typeof withQueryClient>['queryClient'];
let restore: (() => void)[] = [];

beforeEach(() => {
  const cache = withQueryClient();
  queryClient = cache.queryClient;
  const setCapacity = vi.fn().mockResolvedValue({});
  restore = [cache.restore, withRegistry({ apps: { appsRepository: { setCapacity } } })];
});

afterEach(() => restore.forEach(undo => undo()));

it('reads the slot usage again after a change of the jobs at once of a runner', async () => {
  const { queryKey } = slotUsageQueries.lastDay('ws-1');
  queryClient.setQueryData(queryKey, { hours: [] } as never);

  await queryClient
    .getMutationCache()
    .build(queryClient, appMutations.setCapacity())
    .execute({ appId: 'a-1', capacity: 3 });

  expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true);
});
