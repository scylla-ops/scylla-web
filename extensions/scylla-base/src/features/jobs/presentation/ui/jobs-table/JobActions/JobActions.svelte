<script lang="ts">
  import EyeIcon from '@lucide/svelte/icons/eye';
  import HashIcon from '@lucide/svelte/icons/hash';
  import MoreHorizontalIcon from '@lucide/svelte/icons/more-horizontal';
  import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw';
  import TrashIcon from '@lucide/svelte/icons/trash';
  import CircleStopIcon from '@lucide/svelte/icons/circle-stop';
  import { Permission, can } from '@platform/authz';
  import {
    buttonVariants,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
  } from '@scylla/ui/primitives';
  import { ContextMenu, IconButton, getDataTableLayout, type ContextMenuGroup } from '@scylla/ui';
  import { createCompactContainer } from '@scylla/ui/state';
  import { cn, copyToClipboard } from '@scylla/ui/utils';
  import { t } from '@scylla/ui/i18n';
  import { jobsMessages } from '@base/features/jobs/presentation/messages/jobs.messages.ts';

  interface Props {
    /** The job of the row: the context menu copies its id. */
    jobId: string;
    onView: (event: Event) => void;
    onDelete: (event: Event) => void;
    onRerun?: (event: Event) => void;
    isRerunning?: boolean;
    /** Only for a pending or running job. */
    onCancel?: (event: Event) => void;
    isCancelling?: boolean;
  }

  let {
    jobId,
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

  // Three 32 px buttons and their two 8 px gaps. A card gives the buttons the width they need.
  const container = createCompactContainer(3 * 32 + 2 * 8);
  const layout = getDataTableLayout();
  const asMenu = $derived(container.isCompact && !layout.isCard);

  // The menu of a right click on the row: the actions of the buttons, and the copy of the id.
  const menu: ContextMenuGroup[] = $derived([
    {
      items: [
        { label: t(jobsMessages.view), icon: EyeIcon, onSelect: onView },
        canRerun &&
          onRerun && {
            label: t(jobsMessages.rerun),
            icon: RotateCcwIcon,
            disabled: isRerunning,
            onSelect: onRerun,
          },
        canCancel &&
          onCancel && {
            label: t(jobsMessages.cancel),
            icon: CircleStopIcon,
            disabled: isCancelling,
            onSelect: onCancel,
          },
      ],
    },
    {
      items: [
        {
          label: t(jobsMessages.copyId),
          icon: HashIcon,
          onSelect: () => void copyToClipboard(jobId, { copied: t(jobsMessages.idCopied) }),
        },
      ],
    },
    {
      items: [
        canDelete && {
          label: t(jobsMessages.delete),
          icon: TrashIcon,
          variant: 'destructive',
          dialog: true,
          onSelect: onDelete,
        },
      ],
    },
  ]);
</script>

<ContextMenu groups={menu} label={t(jobsMessages.jobActions)} />

<!-- Falls back to a menu when the column is too narrow. -->
<div {@attach container.measure} class="flex w-full items-center justify-center gap-2 shrink-0">
  {#if asMenu}
    <DropdownMenu>
      <DropdownMenuTrigger
        class={cn(
          buttonVariants({ variant: 'ghost', size: 'icon' }),
          'h-8 w-8 shrink-0 rounded-full text-muted-foreground hover:text-foreground',
        )}
        onclick={(event: MouseEvent) => event.stopPropagation()}
      >
        <MoreHorizontalIcon class="w-4 h-4" />
        <span class="sr-only">{t(jobsMessages.jobActions)}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" class="w-40">
        <DropdownMenuItem onSelect={onView}>
          <EyeIcon class="w-4 h-4 mr-2" />
          {t(jobsMessages.view)}
        </DropdownMenuItem>
        {#if canRerun && onRerun}
          <DropdownMenuItem onSelect={onRerun} disabled={isRerunning}>
            <RotateCcwIcon class="w-4 h-4 mr-2" />
            {t(jobsMessages.rerun)}
          </DropdownMenuItem>
        {/if}
        {#if canCancel && onCancel}
          <DropdownMenuItem onSelect={onCancel} disabled={isCancelling}>
            <CircleStopIcon class="w-4 h-4 mr-2" />
            {t(jobsMessages.cancel)}
          </DropdownMenuItem>
        {/if}
        {#if canDelete}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            <TrashIcon class="w-4 h-4 mr-2" />
            {t(jobsMessages.delete)}
          </DropdownMenuItem>
        {/if}
      </DropdownMenuContent>
    </DropdownMenu>
  {:else}
    <IconButton icon={EyeIcon} tooltip={t(jobsMessages.view)} onclick={onView} />

    {#if canRerun && onRerun}
      <IconButton
        icon={RotateCcwIcon}
        tooltip={t(jobsMessages.rerun)}
        onclick={onRerun}
        busy={isRerunning}
      />
    {/if}

    {#if canCancel && onCancel}
      <IconButton
        icon={CircleStopIcon}
        tooltip={t(jobsMessages.cancel)}
        onclick={onCancel}
        busy={isCancelling}
      />
    {/if}

    {#if canDelete}
      <IconButton
        icon={TrashIcon}
        tooltip={t(jobsMessages.delete)}
        onclick={onDelete}
        variant="destructive"
      />
    {/if}
  {/if}
</div>
