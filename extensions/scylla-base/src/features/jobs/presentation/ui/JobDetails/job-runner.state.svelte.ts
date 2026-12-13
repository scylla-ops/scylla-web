import { Permission, can } from '@platform/authz';
import { activeWorkspaceSlug, contextStore } from '@platform/context';
import { createQuery } from '@scylla/core-sdk';
import { toRune } from '@scylla/ui/stores';
import { runnerProfile, appQueries } from '@base/features/apps';

/**
 * The runner of a job: its name, its icon, and the link of its page. The runner page needs READ_APP:
 * without it, the id stays plain text, with the default icon and no link.
 */
export const createJobRunner = (runnerId: () => string | undefined) => {
  const context = toRune(contextStore);
  const workspaceId = $derived(context().workspace.id ?? '');
  const canOpen = $derived(can(Permission.READ_APP, { workspaceId }));
  const runner = createQuery(() => ({
    ...appQueries.byId(runnerId() ?? '', workspaceId),
    refetchInterval: false,
  }));

  const hrefOf = (id: string) => `/${activeWorkspaceSlug() ?? ''}/runners/${id}`;
  const nameOf = () => {
    const id = runnerId() ?? '';
    return canOpen ? (runner.data?.app.name ?? id) : id;
  };

  return {
    /** The name once it arrives, the id before. */
    get name() {
      return nameOf();
    },
    /** For `IdentityAvatar`: the icon that an admin chose, or the default icon of a runner. */
    get profile() {
      return runnerProfile({ name: nameOf(), icon: canOpen ? runner.data?.app.icon : undefined });
    },
    get href() {
      const id = runnerId();
      return canOpen && id ? hrefOf(id) : undefined;
    },
    /** The link of another runner, or `undefined` without READ_APP. */
    get hrefOf() {
      return canOpen ? hrefOf : undefined;
    },
  };
};
