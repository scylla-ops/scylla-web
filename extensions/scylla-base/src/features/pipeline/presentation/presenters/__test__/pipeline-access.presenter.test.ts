import { afterEach, beforeEach, expect, it } from 'vitest';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { withQueryClient } from '@test/render.ts';
import { PIPELINE_QUERY_KEY } from '../../pipeline.query-keys.ts';
import { canOpenPipeline } from '../pipeline-access.presenter.ts';

let cache: ReturnType<typeof withQueryClient>;
beforeEach(() => (cache = withQueryClient()));
afterEach(() => {
  cache.restore();
  permissionsStore.setState({ permissions: null });
});

const grant = (...permissions: Permission[]) =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        { scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'restricted', permissions } },
      ],
    },
  });

it('opens the editor to a person who can change the pipeline, and a file pipeline to a reader', () => {
  grant(Permission.READ_PIPELINE);
  expect(canOpenPipeline('p-1')).toBe(false);
  cache.queryClient.setQueryData(PIPELINE_QUERY_KEY('p-1'), { origin: { source: 'editor' } });
  expect(canOpenPipeline('p-1')).toBe(false);
  cache.queryClient.setQueryData(PIPELINE_QUERY_KEY('p-1'), { origin: { source: 'file' } });
  expect(canOpenPipeline('p-1')).toBe(true);

  grant(Permission.UPDATE_PIPELINE);
  expect(canOpenPipeline('p-2')).toBe(true);
});
