<script lang="ts">
  import EyeIcon from '@lucide/svelte/icons/eye';
  import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw';
  import TrashIcon from '@lucide/svelte/icons/trash-2';
  import CircleStopIcon from '@lucide/svelte/icons/circle-stop';
  import { Permission, can } from '@platform/authz';
  import { DropdownMenuItem, DropdownMenuSeparator } from '@scylla/ui/primitives';
  import { IconButton, RowActions } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { jobsMessages } from '@base/features/jobs/presentation/messages/jobs.messages.ts';

  interface Props {
    /** The short ID of the job: it names the menu and the View button. */
    name: string;
    onView: (event: Event) => void;
    onDelete: (event: Event) => void;
    onRerun?: (event: Event) => void;
    isRerunning?: boolean;
    /** Only for a pending or running job. */
    onCancel?: (event: Event) => void;
    isCancelling?: boolean;
  }

  let {
    name,
    onView,
    onDelete,
    onRerun,
    isRerunning = false,
    onCancel,
    isCancelling = false,
  }: Props = $props();

  const canDelete = $derived(can(Permission.DELETE_JOB));
  const canRerun = $derived(!!onRerun && can(Permission.CREATE_JOB));
  const canCancel = $derived(!!onCancel && can(Permission.UPDATE_JOB));
</script>

<RowActions {name} menu={canRerun || canCancel || canDelete}>
  {#snippet primary()}
    <IconButton
      icon={EyeIcon}
      tooltip={t(jobsMessages.view)}
      label={t(jobsMessages.viewJob(name))}
      onclick={onView}
    />
  {/snippet}
  {#if canRerun}
    <DropdownMenuItem onSelect={onRerun} disabled={isRerunning}>
      <RotateCcwIcon />
      {t(jobsMessages.rerun)}
    </DropdownMenuItem>
  {/if}
  {#if canCancel}
    <DropdownMenuItem onSelect={onCancel} disabled={isCancelling}>
      <CircleStopIcon />
      {t(jobsMessages.cancel)}
    </DropdownMenuItem>
  {/if}
  {#if canDelete}
    {#if canRerun || canCancel}
      <DropdownMenuSeparator />
    {/if}
    <DropdownMenuItem variant="destructive" onSelect={onDelete}>
      <TrashIcon />
      {t(jobsMessages.delete)}
    </DropdownMenuItem>
  {/if}
</RowActions>
