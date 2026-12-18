<script lang="ts">
  import EditIcon from '@lucide/svelte/icons/pencil';
  import HashIcon from '@lucide/svelte/icons/hash';
  import Loader2Icon from '@lucide/svelte/icons/loader-2';
  import MoreHorizontalIcon from '@lucide/svelte/icons/more-horizontal';
  import PlayIcon from '@lucide/svelte/icons/play';
  import PowerIcon from '@lucide/svelte/icons/power';
  import PowerOffIcon from '@lucide/svelte/icons/power-off';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import { can, Permission } from '@platform/authz';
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
  import { triggersMessages } from '@base/features/triggers/presentation/messages/triggers.messages.ts';

  interface Props {
    /** The trigger of the row: the context menu copies its id and has its name. */
    triggerId: string;
    triggerName: string;
    onFire: (event: Event) => void;
    onEdit: (event: Event) => void;
    onDelete: (event: Event) => void;
    isFiring?: boolean;
    /** The state of the switch of the row, which the context menu also changes. */
    enabled?: boolean;
    onSetEnabled?: (enabled: boolean) => void;
  }

  let {
    triggerId,
    triggerName,
    onFire,
    onEdit,
    onDelete,
    isFiring = false,
    enabled,
    onSetEnabled,
  }: Props = $props();

  const canManage = $derived(can(Permission.MANAGE_TRIGGERS));

  const container = createCompactContainer();
  const layout = getDataTableLayout();
  const asMenu = $derived(container.isCompact || layout.isCard);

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

<ContextMenu groups={menu} label={triggerName} />

<!-- Every action writes: all hidden without `MANAGE_TRIGGERS`. A menu when the column is narrow. -->
{#if canManage}
  <div
    {@attach container.measure}
    class="flex w-full shrink-0 items-center justify-center gap-1"
  >
    {#if asMenu}
      <DropdownMenu>
        <DropdownMenuTrigger
          class={cn(
            buttonVariants({ variant: 'ghost', size: 'icon' }),
            'h-8 w-8 shrink-0 rounded-full text-muted-foreground hover:text-foreground',
          )}
          onclick={(event: MouseEvent) => event.stopPropagation()}
        >
          <MoreHorizontalIcon class="h-4 w-4" />
          <span class="sr-only">{t(triggersMessages.triggerActions)}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-40">
          <DropdownMenuItem onSelect={onFire} disabled={isFiring}>
            <PlayIcon class="mr-2 h-4 w-4" />
            {t(triggersMessages.fireNow)}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onEdit}>
            <EditIcon class="mr-2 h-4 w-4" />
            {t(triggersMessages.edit)}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            <Trash2Icon class="mr-2 h-4 w-4" />
            {t(triggersMessages.delete)}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    {:else}
      <IconButton
        icon={isFiring ? Loader2Icon : PlayIcon}
        tooltip={t(triggersMessages.fireNow)}
        onclick={onFire}
        busy={isFiring}
        iconClass={isFiring ? 'animate-spin' : 'fill-current'}
      />
      <IconButton icon={EditIcon} tooltip={t(triggersMessages.edit)} onclick={onEdit} />
      <IconButton
        icon={Trash2Icon}
        tooltip={t(triggersMessages.delete)}
        onclick={onDelete}
        variant="destructive"
      />
    {/if}
  </div>
{/if}
