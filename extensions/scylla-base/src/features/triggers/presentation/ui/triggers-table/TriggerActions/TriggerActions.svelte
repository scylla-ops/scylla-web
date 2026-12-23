<script lang="ts">
  import EditIcon from '@lucide/svelte/icons/pencil';
  import Loader2Icon from '@lucide/svelte/icons/loader-2';
  import PlayIcon from '@lucide/svelte/icons/play';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import { can, Permission } from '@platform/authz';
  import { DropdownMenuItem, DropdownMenuSeparator } from '@scylla/ui/primitives';
  import { IconButton, RowActions } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { triggersMessages } from '@base/features/triggers/presentation/messages/triggers.messages.ts';

  interface Props {
    /** The name of the trigger: it names the menu and the Fire now button. */
    name: string;
    onFire: (event: Event) => void;
    onEdit: (event: Event) => void;
    onDelete: (event: Event) => void;
    isFiring?: boolean;
    /** A trigger of a pipeline file: only the file changes it. */
    fromFile?: boolean;
  }

  let { name, onFire, onEdit, onDelete, isFiring = false, fromFile = false }: Props = $props();

  const canManage = $derived(can(Permission.MANAGE_TRIGGERS));
</script>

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
