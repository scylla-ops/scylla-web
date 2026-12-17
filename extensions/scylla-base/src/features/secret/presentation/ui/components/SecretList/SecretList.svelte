<script lang="ts">
  import HashIcon from '@lucide/svelte/icons/hash';
  import KeyRoundIcon from '@lucide/svelte/icons/key-round';
  import PencilIcon from '@lucide/svelte/icons/pencil';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import { i18n } from '@lingui/core';
  import { Permission, can } from '@platform/authz';
  import { createMutation } from '@scylla/core-sdk';
  import { Button } from '@scylla/ui/primitives';
  import {
    ConfirmOperationAlertDialog,
    ContextMenu,
    CopyableText,
    DataTable,
    type ContextMenuGroup,
  } from '@scylla/ui';
  import { createSelection } from '@scylla/ui/state';
  import { formatDay } from '@shared/utils/date-utils.ts';
  import { copyToClipboard, toast } from '@scylla/ui/utils';
  import { ToastMessages } from '@shared/utils/toast-messages.ts';
  import { t } from '@scylla/ui/i18n';
  import type { SecretEntity } from '@base/features/secret/domain/entities/secret.entity.ts';
  import { secretMutations } from '@base/features/secret/presentation/secret.queries.ts';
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

  let pendingDeletion = $state<string | null>(null);
  let editing = $state<SecretEntity | null>(null);

  const canUpdate = $derived(can(Permission.UPDATE_SECRET, { projectId }));
  const canDelete = $derived(can(Permission.DELETE_SECRET, { projectId }));

  const confirmDelete = () => {
    const secretId = pendingDeletion;
    if (!secretId) return;

    deleteSecret.mutate(secretId, {
      onSuccess: () => toast.success(i18n._(ToastMessages.SECRET_DELETE)),
    });
    // Drops the row from the selection, if it was selected.
    selection.select(secretId);
    pendingDeletion = null;
  };

  // The menu of a right click on a row: the actions of its buttons, and the copy of the id.
  const menuOf = (secret: SecretEntity): ContextMenuGroup[] => [
    {
      items: [
        canUpdate && {
          label: t(secretMessages.editSecret),
          icon: PencilIcon,
          dialog: true,
          onSelect: () => (editing = secret),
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
          dialog: true,
          onSelect: () => (pendingDeletion = secret.id),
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
    <div class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
      <KeyRoundIcon class="size-4 text-primary" />
    </div>
    <div class="flex min-w-0 flex-col text-start">
      <p class="truncate font-semibold text-foreground">{secret.name}</p>
      <!-- The id: a secret's value never reaches the client. -->
      <CopyableText class="text-xs text-muted-foreground/80" value={secret.id} />
    </div>
  </div>
{/snippet}

{#snippet createdCell(secret: SecretEntity)}
  <span class="text-sm whitespace-nowrap text-muted-foreground">{formatDay(secret.createdAt)}</span>
{/snippet}

{#snippet actionsCell(secret: SecretEntity)}
  <ContextMenu groups={menuOf(secret)} label={secret.name} />
  {#if canUpdate}
    <Button
      type="button"
      variant="ghost"
      size="icon"
      class="size-8"
      onclick={event => {
        event.stopPropagation();
        editing = secret;
      }}
    >
      <PencilIcon class="size-4" />
      <span class="sr-only">{t(secretMessages.editSecret)}</span>
    </Button>
  {/if}
  {#if canDelete}
    <Button
      type="button"
      variant="ghost-destructive"
      size="icon"
      class="size-8"
      onclick={event => {
        // A click on the row toggles its selection; deleting must not.
        event.stopPropagation();
        pendingDeletion = secret.id;
      }}
    >
      <Trash2Icon class="size-4" />
      <span class="sr-only">{t(secretMessages.deleteSecret)}</span>
    </Button>
  {/if}
{/snippet}

<DataTable
  {columns}
  data={secrets}
  isRowSelected={secret => selection.selectedIds.includes(secret.id)}
  onRowClick={row => selection.select(row.original.id)}
  getRowId={secret => secret.id}
  alignColumnsCenter
/>

<EditSecretDialog secret={editing} {projectId} onClose={() => (editing = null)} />

<ConfirmOperationAlertDialog
  open={pendingDeletion !== null}
  onOpenChange={open => {
    if (!open) pendingDeletion = null;
  }}
  onContinue={confirmDelete}
/>
