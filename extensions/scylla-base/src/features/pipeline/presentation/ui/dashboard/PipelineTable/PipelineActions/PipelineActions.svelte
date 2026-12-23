<script lang="ts">
  import CopyIcon from '@lucide/svelte/icons/copy';
  import EyeIcon from '@lucide/svelte/icons/eye';
  import HashIcon from '@lucide/svelte/icons/hash';
  import ListChecksIcon from '@lucide/svelte/icons/list-checks';
  import Loader2Icon from '@lucide/svelte/icons/loader-2';
  import PencilIcon from '@lucide/svelte/icons/pencil';
  import PlayIcon from '@lucide/svelte/icons/play';
  import ZapIcon from '@lucide/svelte/icons/zap';
  import { Permission, can } from '@platform/authz';
  import { DropdownMenuItem } from '@scylla/ui/primitives';
  import { ContextMenu, IconButton, RowActions, type ContextMenuGroup } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { copyToClipboard } from '@scylla/ui/utils';
  import { fileMessages } from '@base/features/pipeline/presentation/messages/file.messages.ts';
  import { pipelineMessages } from '@base/features/pipeline/presentation/messages/pipeline.messages.ts';

  interface Props {
    /** The pipeline of the row: the context menu copies its id. */
    pipelineId: string;
    /** The name of the pipeline: it names the menu and the Run button. */
    name: string;
    onRun: (event: Event) => void;
    onEdit: (event: Event) => void;
    onDuplicate: (event: Event) => void;
    onViewJobs?: (event: Event) => void;
    onViewTriggers?: (event: Event) => void;
    isRunning?: boolean;
    isDuplicating?: boolean;
    /** A file pipeline is read only: `onEdit` opens its page, for the readers. */
    fromFile?: boolean;
  }

  let {
    pipelineId,
    name,
    onRun,
    onEdit,
    onDuplicate,
    onViewJobs,
    onViewTriggers,
    isRunning = false,
    isDuplicating = false,
    fromFile = false,
  }: Props = $props();

  const canRun = $derived(can(Permission.RUN_PIPELINE));
  const canEdit = $derived(can(fromFile ? Permission.READ_PIPELINE : Permission.UPDATE_PIPELINE));
  const EditIcon = $derived(fromFile ? EyeIcon : PencilIcon);
  const canDuplicate = $derived(can(Permission.CREATE_PIPELINE));
  const showTriggers = $derived(!!onViewTriggers && can(Permission.MANAGE_TRIGGERS));

  // The menu of a right click on the row: the actions of the buttons, and the copy of the id.
  const menu: ContextMenuGroup[] = $derived([
    {
      items: [
        canRun && { label: t(pipelineMessages.run), icon: PlayIcon, disabled: isRunning, onSelect: onRun },
        canEdit && {
          label: fromFile ? t(fileMessages.view) : t(pipelineMessages.edit),
          icon: EditIcon,
          onSelect: onEdit,
        },
        canDuplicate && {
          label: t(pipelineMessages.duplicate),
          icon: CopyIcon,
          disabled: isDuplicating,
          onSelect: onDuplicate,
        },
      ],
    },
    {
      items: [
        {
          label: t(pipelineMessages.copyId),
          icon: HashIcon,
          onSelect: () => void copyToClipboard(pipelineId, { copied: t(pipelineMessages.idCopied) }),
        },
      ],
    },
    {
      items: [
        onViewJobs && { label: t(pipelineMessages.viewJobs), icon: ListChecksIcon, onSelect: onViewJobs },
        showTriggers &&
          onViewTriggers && { label: t(pipelineMessages.triggers), icon: ZapIcon, onSelect: onViewTriggers },
      ],
    },
  ]);
</script>

<ContextMenu groups={menu} label={name} />

<RowActions {name} menu={canEdit || canDuplicate || !!onViewJobs || showTriggers}>
  {#snippet primary()}
    {#if canRun}
      <span data-tour="pipeline-run" class="contents">
        <IconButton
          icon={isRunning ? Loader2Icon : PlayIcon}
          tooltip={t(pipelineMessages.run)}
          label={t(pipelineMessages.runNamed(name))}
          onclick={onRun}
          busy={isRunning}
          iconClass={isRunning ? 'animate-spin' : 'fill-current'}
        />
      </span>
    {/if}
  {/snippet}
  {#if canEdit}
    <DropdownMenuItem onSelect={onEdit}>
      <EditIcon />
      {fromFile ? t(fileMessages.view) : t(pipelineMessages.edit)}
    </DropdownMenuItem>
  {/if}
  {#if canDuplicate}
    <DropdownMenuItem onSelect={onDuplicate} disabled={isDuplicating}>
      <CopyIcon />
      {t(pipelineMessages.duplicate)}
    </DropdownMenuItem>
  {/if}
  {#if onViewJobs}
    <DropdownMenuItem onSelect={onViewJobs}>
      <ListChecksIcon />
      {t(pipelineMessages.viewJobs)}
    </DropdownMenuItem>
  {/if}
  {#if showTriggers}
    <DropdownMenuItem onSelect={onViewTriggers}>
      <ZapIcon />
      {t(pipelineMessages.triggers)}
    </DropdownMenuItem>
  {/if}
</RowActions>
