<script lang="ts">
  import ArrowRightIcon from '@lucide/svelte/icons/arrow-right';
  import CopyIcon from '@lucide/svelte/icons/copy';
  import KeyRoundIcon from '@lucide/svelte/icons/key-round';
  import PowerIcon from '@lucide/svelte/icons/power';
  import PowerOffIcon from '@lucide/svelte/icons/power-off';
  import TerminalIcon from '@lucide/svelte/icons/terminal';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import { RowActions } from '@scylla/ui';
  import { DropdownMenuItem, DropdownMenuSeparator } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { copyToClipboard } from '@scylla/ui/utils';
  import { appStateOf, type AppEntity } from '@base/features/apps/domain/entities/app.entity.ts';
  import { runnersListMessages as messages } from '@base/features/apps/presentation/messages/runners-list.messages.ts';

  interface Props {
    app: AppEntity;
    openLabel: string;
    onOpen: () => void;
    /** A new join code on the page of a new runner. Absent: the user may not make one. */
    onConnect?: () => void;
    /** Absent: the user may not disable, enable or delete the app. */
    onDisable?: () => void;
    onEnable?: () => void;
    onDelete?: () => void;
  }

  let { app, openLabel, onOpen, onConnect, onDisable, onEnable, onDelete }: Props = $props();

  const enableShown = $derived(!!app.disabledAt && !!onEnable);
  const disableShown = $derived(!enableShown && !!onDisable);
</script>

<RowActions name={app.name} menuClass="w-60">
  <DropdownMenuItem onSelect={onOpen}>
    <ArrowRightIcon class="size-4" aria-hidden="true" />
    {openLabel}
  </DropdownMenuItem>
  <DropdownMenuItem onSelect={() => copyToClipboard(app.id, { copied: t(messages.idCopied) })}>
    <CopyIcon class="size-4" aria-hidden="true" />
    {t(messages.copyId)}
  </DropdownMenuItem>
  {#if onConnect && !app.disabledAt}
    {@const never = appStateOf(app) === 'never'}
    <DropdownMenuItem onSelect={onConnect}>
      {#if never}
        <TerminalIcon class="size-4" aria-hidden="true" />
        {t(messages.finishSetup)}
      {:else}
        <KeyRoundIcon class="size-4" aria-hidden="true" />
        {t(messages.newJoinCode)}
      {/if}
    </DropdownMenuItem>
  {/if}
  {#if enableShown}
    <DropdownMenuItem onSelect={onEnable}>
      <PowerIcon class="size-4" aria-hidden="true" />
      {t(messages.enable)}
    </DropdownMenuItem>
  {/if}
  {#if disableShown || onDelete}
    <DropdownMenuSeparator />
  {/if}
  {#if disableShown}
    <DropdownMenuItem variant="destructive" onSelect={onDisable}>
      <PowerOffIcon class="size-4" aria-hidden="true" />
      {t(messages.disable)}
    </DropdownMenuItem>
  {/if}
  {#if onDelete}
    <DropdownMenuItem variant="destructive" onSelect={onDelete}>
      <Trash2Icon class="size-4" aria-hidden="true" />
      {t(messages.delete)}
    </DropdownMenuItem>
  {/if}
</RowActions>
