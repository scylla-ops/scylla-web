<script lang="ts">
  import HashIcon from '@lucide/svelte/icons/hash';
  import KeyRoundIcon from '@lucide/svelte/icons/key-round';
  import PencilIcon from '@lucide/svelte/icons/pencil';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import { i18n } from '@lingui/core';
  import { Permission, can } from '@platform/authz';
  import { createMutation } from '@scylla/core-sdk';
  import { DropdownMenuItem } from '@scylla/ui/primitives';
  import {
    ConfirmOperationAlertDialog,
    ContextMenu,
    CopyableText,
    DataTable,
    IconButton,
    RowActions,
    type ContextMenuGroup,
  } from '@scylla/ui';
  import { createDialogTarget, createSelection } from '@scylla/ui/state';
  import { formatDay } from '@shared/utils/date-utils.ts';
  import { copyToClipboard, toast } from '@scylla/ui/utils';
  import { ToastMessages } from '@shared/utils/toast-messages.ts';
  import { t } from '@scylla/ui/i18n';
  import type { SecretEntity } from '@base/features/secret/domain/entities/secret.entity.ts';
  import { secretMutations } from '@base/features/secret/presentation/secret.queries.ts';
  import { editSecretMessages } from '@base/features/secret/presentation/messages/edit-secret.messages.ts';
  import { secretMessages } from '@base/features/secret/presentation/messages/secret.messages.ts';
  import EditSecretDialog from '../../EditSecretDialog/EditSecretDialog.svelte';
  import { secretColumns } from './secret-list.columns.ts';

  interface Props {
    secrets: SecretEntity[];
    projectId: string;
  }

  let { secrets, projectId }: Props = $props();

  const selection = createSelection('secrets');
  const deleteSecret = createMutation(() => secretMutations.remove(projectId));

  const deleting = createDialogTarget<SecretEntity>();
  const editing = createDialogTarget<SecretEntity>();

  const canUpdate = $derived(can(Permission.UPDATE_SECRET, { projectId }));
  const canDelete = $derived(can(Permission.DELETE_SECRET, { projectId }));

  const confirmDelete = () => {
    const secretId = deleting.current?.id;
    if (!secretId) return;

    deleting.close();
    deleteSecret
      .mutateAsync(secretId)
      // `select` is a toggle: it drops a selected row, and would select another one.
      .then(() => {
        if (selection.selectedIds.includes(secretId)) selection.select(secretId);
        toast.success(i18n._(ToastMessages.SECRET_DELETE));
      })
      .catch(() => {
        // The global mutation handler toasts the error.
      });
  };

  // The menu of a right click on a row: the actions of its buttons, and the copy of the id.
  const menuOf = (secret: SecretEntity): ContextMenuGroup[] => [
    {
      items: [
        canUpdate && {
          label: t(secretMessages.editSecret),
          icon: PencilIcon,
          onSelect: () => editing.open(secret),
        },
      ],
    },
    {
      items: [
        {
          label: t(secretMessages.copyId),
          icon: HashIcon,
          onSelect: () => void copyToClipboard(secret.id, { copied: t(secretMessages.idCopied) }),
        },
      ],
    },
    {
      items: [
        canDelete && {
          label: t(secretMessages.deleteSecret),
          icon: Trash2Icon,
          variant: 'destructive',
          onSelect: () => deleting.open(secret),
        },
      ],
    },
  ];

  const columns = $derived(
    secretColumns({ name: nameCell, createdAt: createdCell, actions: actionsCell }),
  );
</script>

{#snippet nameCell(secret: SecretEntity)}
  <div class="flex w-full min-w-0 flex-row items-center gap-4">
    <div
      class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10"
      data-part="secret-tile"
    >
      <KeyRoundIcon class="size-4 text-primary" />
    </div>
    <div class="flex min-w-0 flex-col text-start">
      <p class="truncate font-semibold text-foreground">{secret.name}</p>
      <!-- The id: a secret's value never reaches the client. In a row, its button of 24 px takes
        16 px, the height of the line. A card has no room for the ring of this button. -->
      <CopyableText
        class="text-xs text-muted-foreground/80"
        copyButtonClass="in-[tr]:-my-1 in-[tr]:size-6"
        value={secret.id}
      />
    </div>
  </div>
{/snippet}

{#snippet createdCell(secret: SecretEntity)}
  <span class="text-sm whitespace-nowrap text-muted-foreground">{formatDay(secret.createdAt)}</span>
{/snippet}

{#snippet actionsCell(secret: SecretEntity)}
  <ContextMenu groups={menuOf(secret)} label={secret.name} />
  <RowActions name={secret.name} menu={canDelete}>
    {#snippet primary()}
      {#if canUpdate}
        <IconButton
          icon={PencilIcon}
          tooltip={t(secretMessages.editSecret)}
          label={t(editSecretMessages.title(secret.name))}
          onclick={event => {
            // A click on the row toggles its selection; an action must not.
            event.stopPropagation();
            editing.open(secret);
          }}
        />
      {/if}
    {/snippet}
    <DropdownMenuItem variant="destructive" onSelect={() => deleting.open(secret)}>
      <Trash2Icon />
      {t(secretMessages.deleteSecret)}
    </DropdownMenuItem>
  </RowActions>
{/snippet}

<DataTable
  {columns}
  data={secrets}
  isRowSelected={secret => selection.selectedIds.includes(secret.id)}
  onRowClick={row => selection.select(row.original.id)}
  getRowId={secret => secret.id}
/>

<EditSecretDialog
  open={editing.current !== null}
  secret={editing.shown}
  {projectId}
  onClose={editing.close}
/>

<ConfirmOperationAlertDialog
  open={deleting.current !== null}
  onOpenChange={open => {
    if (!open) deleting.close();
  }}
  onContinue={confirmDelete}
  title={t(secretMessages.deleteTitle(deleting.shown?.name ?? ''))}
  continueLabel={t(secretMessages.delete)}
/>
