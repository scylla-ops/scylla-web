import { contextStore, currentPathname, openWorkspace } from '@platform/context';
import { createMutation, createQuery } from '@scylla/core-sdk';
import { toRune } from '@scylla/ui/stores';
import type { FormValues, IconChoice } from '@scylla/ui';
import { workspaceIconChange, workspaceMutations, workspaceQueries } from '@base/features/workspace';
import { syncMyPermissions } from '@base/features/access';
import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
import { layoutMessages } from './messages/layout.messages.ts';

/** Loads the user's workspaces and keeps the permissions in sync with the context. Create it once, in `Layout`. */
export const createShell = () => {
  const workspaces = createQuery(() => workspaceQueries.mine());
  const createWorkspace = createMutation(() => workspaceMutations.create());
  /** From the submit: the icon is read before the call starts. */
  let sending = $state(false);
  const isCreating = $derived(sending || createWorkspace.isPending);
  const context = toRune(contextStore);

  $effect(() => {
    const { workspace, project } = context();
    // A change of page too: it reads again the permissions whose last read failed, and only them.
    void currentPathname();
    syncMyPermissions(workspace.id, project.id);
  });

  return {
    /** The list did not load: nobody knows whether the user has a workspace. Read it first. */
    get failure() {
      return titledLoadFailureOf(workspaces, layoutMessages.workspacesLoadError);
    },
    get isLoading() {
      return workspaces.isLoading;
    },
    get hasWorkspaces() {
      return (workspaces.data?.length ?? 0) > 0;
    },
    get isCreating() {
      return isCreating;
    },
    /** The icon goes in the same create as in the dialog of the switcher. */
    createFirstWorkspace: async (
      { name, slug }: FormValues<'name' | 'slug'>,
      icon: IconChoice = { kind: 'default' },
    ) => {
      if (!name.trim() || isCreating) return;

      sending = true;
      try {
        const iconChange = await workspaceIconChange(icon, undefined);
        createWorkspace.mutate(
          { name: name.trim(), slug: slug.trim() || undefined, icon: iconChange },
          { onSuccess: workspace => openWorkspace(workspace) },
        );
      } finally {
        sending = false;
      }
    },
  };
};

export type Shell = ReturnType<typeof createShell>;
