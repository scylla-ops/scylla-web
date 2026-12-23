<script lang="ts">
  import EditIcon from '@lucide/svelte/icons/pencil';
  import HashIcon from '@lucide/svelte/icons/hash';
  import Loader2Icon from '@lucide/svelte/icons/loader-2';
  import PlayIcon from '@lucide/svelte/icons/play';
  import PowerIcon from '@lucide/svelte/icons/power';
  import PowerOffIcon from '@lucide/svelte/icons/power-off';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import { can, Permission } from '@platform/authz';
  import { DropdownMenuItem, DropdownMenuSeparator } from '@scylla/ui/primitives';
  import { ContextMenu, IconButton, RowActions, type ContextMenuGroup } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { copyToClipboard } from '@scylla/ui/utils';
  import { triggersMessages } from '@base/features/triggers/presentation/messages/triggers.messages.ts';

  interface Props {
    /** The trigger of the row: the context menu copies its id. */
    triggerId: string;
    /** The name of the trigger: it names the menu and the Fire now button. */
    name: string;
    onFire: (event: Event) => void;
    onEdit: (event: Event) => void;
    onDelete: (event: Event) => void;
    isFiring?: boolean;
    /** A trigger of a pipeline file: only the file changes it. */
    fromFile?: boolean;
    /** The state of the switch of the row, which the context menu also changes. */
    enabled?: boolean;
    onSetEnabled?: (enabled: boolean) => void;
  }

  let {
    triggerId,
    name,
    onFire,
    onEdit,
    onDelete,
    isFiring = false,
    fromFile = false,
    enabled,
    onSetEnabled,
  }: Props = $props();

  const canManage = $derived(can(Permission.MANAGE_TRIGGERS));

  // The menu of a right click on the row: the actions of the buttons and of the switch, and the
  // copy of the id.
  const menu: ContextMenuGroup[] = $derived([
    {
      items: [
        canManage && {
          label: t(triggersMessages.fireNow),
          icon: PlayIcon,
          disabled: isFiring,
          onSelect: onFire,
        },
        canManage && { label: t(triggersMessages.edit), icon: EditIcon, onSelect: onEdit },
        canManage &&
          onSetEnabled &&
          enabled === false && {
            label: t(triggersMessages.enable),
            icon: PowerIcon,
            onSelect: () => onSetEnabled(true),
          },
      ],
    },
    {
      items: [
        {
          label: t(triggersMessages.copyId),
          icon: HashIcon,
          onSelect: () => void copyToClipboard(triggerId, { copied: t(triggersMessages.idCopied) }),
        },
      ],
    },
    {
      items: [
        canManage &&
          onSetEnabled &&
          enabled === true && {
            label: t(triggersMessages.disable),
            icon: PowerOffIcon,
            variant: 'destructive',
            onSelect: () => onSetEnabled(false),
          },
        canManage && {
          label: t(triggersMessages.delete),
          icon: Trash2Icon,
          variant: 'destructive',
          dialog: true,
          onSelect: onDelete,
        },
      ],
    },
  ]);
</script>

{#if !fromFile}
  <ContextMenu groups={menu} label={name} />
{/if}

<!-- Every action writes: all hidden without `MANAGE_TRIGGERS`. -->
{#if canManage && fromFile}
  <!-- The width of `RowActions`: in a card, the switch has the same place as in the others. -->
  <span class="block h-8 w-17" aria-hidden="true" data-part="trigger-no-actions"></span>
{:else if canManage}
  <RowActions {name}>
    {#snippet primary()}
      <IconButton
        icon={isFiring ? Loader2Icon : PlayIcon}
        tooltip={t(triggersMessages.fireNow)}
        label={t(triggersMessages.fireNamed(name))}
        onclick={onFire}
        busy={isFiring}
        iconClass={isFiring ? 'animate-spin' : 'fill-current'}
      />
    {/snippet}
    <DropdownMenuItem onSelect={onEdit}>
      <EditIcon />
      {t(triggersMessages.edit)}
    </DropdownMenuItem>
    <DropdownMenuSeparator />
    <DropdownMenuItem variant="destructive" onSelect={onDelete}>
      <Trash2Icon />
      {t(triggersMessages.delete)}
    </DropdownMenuItem>
  </RowActions>
{/if}
