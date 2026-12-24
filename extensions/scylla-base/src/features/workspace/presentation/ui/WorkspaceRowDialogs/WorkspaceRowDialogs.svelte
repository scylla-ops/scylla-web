<script lang="ts">
  import { contextStore, openWorkspace } from '@platform/context';
  import { createMutation, createQuery } from '@scylla/core-sdk';
  import { ConfirmOperationAlertDialog } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import type { DialogTarget } from '@scylla/ui/state';
  import type { WorkspaceEntity } from '@base/features/workspace/domain/entities/workspace.entity.ts';
  import {
    workspaceMutations,
    workspaceQueries,
  } from '@base/features/workspace/presentation/workspace.queries.ts';
  import { workspaceMessages } from '@base/features/workspace/presentation/messages/workspace.messages.ts';
  import EditWorkspaceDialog from '../EditWorkspaceDialog/EditWorkspaceDialog.svelte';

  interface Props {
    editing: DialogTarget<WorkspaceEntity>;
    deleting: DialogTarget<WorkspaceEntity>;
  }

  let { editing, deleting }: Props = $props();

  const workspacesQuery = createQuery(() => workspaceQueries.mine());
  const deleteWorkspace = createMutation(() => workspaceMutations.remove());

  /** From the click: `isPending` comes one render later, after the second click of a double click. */
  let sending = $state(false);

  /** Deleting the current workspace moves the context to another one, or to none. */
  const onDeleteWorkspace = async () => {
    const deletedId = deleting.current?.id;
    if (!deletedId || sending) return;

    sending = true;
    try {
      await deleteWorkspace.mutateAsync(deletedId);
      deleting.close();
    } catch {
      // The global mutation handler toasts the error. The dialog stays open.
      return;
    } finally {
      sending = false;
    }

    if (deletedId !== contextStore.getState().workspace.id) return;

    const other = workspacesQuery.data?.find(workspace => workspace.id !== deletedId);
    // The page of a workspace that is gone has no draft to keep, and Back must not return to it.
    if (other) openWorkspace(other, undefined, { replace: true });
    else contextStore.getState().setWorkspace(null, null, null);
  };
</script>

<!-- The dialogs of the actions of a row of `WorkspaceList`. Out of the menu that shows the list: a
     dialog in a menu goes away with it, and the two answer the same Escape. -->
{#if editing.shown}
  <EditWorkspaceDialog
    open={editing.current !== null}
    setOpen={open => {
      if (!open) editing.close();
    }}
    workspace={editing.shown}
  />
{/if}

<ConfirmOperationAlertDialog
  open={deleting.current !== null}
  onOpenChange={open => {
    if (!open) deleting.close();
  }}
  onContinue={onDeleteWorkspace}
  title={t(workspaceMessages.deleteTitle(deleting.shown?.name ?? ''))}
  continueLabel={t(workspaceMessages.delete)}
  isLoading={sending}
/>
