import { createQuery, isRetrying } from '@scylla/core-sdk';
import type { WorkspaceEntity } from '@base/features/workspace/domain/entities/workspace.entity.ts';
import { isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
import { workspaceQueries } from './workspace.queries.ts';

/**
 * The workspace of an id: from the list of the person, else from the server. An instance admin
 * opens the workspaces of other users, and these are not in `mine`.
 */
export const createWorkspaceOf = (workspaceId: () => string | null) => {
  const mine = createQuery(() => workspaceQueries.mine());
  const own = $derived(mine.data?.find(item => item.id === workspaceId()));
  const other = createQuery(() =>
    workspaceQueries.byId(workspaceId(), { enabled: !!mine.data && !own }),
  );

  return {
    get workspace(): WorkspaceEntity | undefined {
      return own ?? other.data;
    },
    get isPending(): boolean {
      return mine.isPending || (!own && other.isLoading);
    },
    /** The list of the person did not load. A refresh that fails keeps the workspace. */
    get isError(): boolean {
      return isLoadFailed(mine);
    },
    get error(): Error | null {
      return mine.error;
    },
    /** The list of the person is read again after a failure: a page keeps its error state. */
    get isRetrying(): boolean {
      return mine.data === undefined && isRetrying(mine);
    },
    retry(): void {
      void mine.refetch();
    },
  };
};
