<script lang="ts">
  import ArrowRightIcon from '@lucide/svelte/icons/arrow-right';
  import CopyIcon from '@lucide/svelte/icons/copy';
  import EllipsisIcon from '@lucide/svelte/icons/ellipsis';
  import KeyRoundIcon from '@lucide/svelte/icons/key-round';
  import PowerIcon from '@lucide/svelte/icons/power';
  import PowerOffIcon from '@lucide/svelte/icons/power-off';
  import TerminalIcon from '@lucide/svelte/icons/terminal';
  import TrashIcon from '@lucide/svelte/icons/trash';
  import { ContextMenu, type ContextMenuGroup } from '@scylla/ui';
  import {
    buttonVariants,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn, copyToClipboard } from '@scylla/ui/utils';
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
  const never = $derived(appStateOf(app) === 'never');
  const copyId = () => copyToClipboard(app.id, { copied: t(messages.idCopied) });

  // The menu of a right click on the row: the items of the kebab menu, in the same order.
  const menu: ContextMenuGroup[] = $derived([
    {
      items: [
        { label: openLabel, icon: ArrowRightIcon, onSelect: onOpen },
        { label: t(messages.copyId), icon: CopyIcon, onSelect: () => void copyId() },
        !!onConnect &&
          !app.disabledAt && {
            label: never ? t(messages.finishSetup) : t(messages.newJoinCode),
            icon: never ? TerminalIcon : KeyRoundIcon,
            onSelect: onConnect,
          },
        enableShown && !!onEnable && { label: t(messages.enable), icon: PowerIcon, onSelect: onEnable },
      ],
    },
    {
      items: [
        disableShown &&
          !!onDisable && {
            label: t(messages.disable),
            icon: PowerOffIcon,
            variant: 'destructive',
            dialog: true,
            onSelect: onDisable,
          },
        !!onDelete && {
          label: t(messages.delete),
          icon: TrashIcon,
          variant: 'destructive',
          dialog: true,
          onSelect: onDelete,
        },
      ],
    },
  ]);
</script>

<ContextMenu groups={menu} label={t(messages.actions(app.name))} />

<DropdownMenu>
  <DropdownMenuTrigger
    class={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'size-8 rounded-full')}
  >
    <EllipsisIcon class="size-4" aria-hidden="true" />
    <span class="sr-only">{t(messages.actions(app.name))}</span>
  </DropdownMenuTrigger>
  <DropdownMenuContent align="end" class="w-48">
    <DropdownMenuItem onSelect={onOpen}>
      <ArrowRightIcon class="size-4" aria-hidden="true" />
      {openLabel}
    </DropdownMenuItem>
    <DropdownMenuItem onSelect={copyId}>
      <CopyIcon class="size-4" aria-hidden="true" />
      {t(messages.copyId)}
    </DropdownMenuItem>
    {#if onConnect && !app.disabledAt}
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
        <TrashIcon class="size-4" aria-hidden="true" />
        {t(messages.delete)}
      </DropdownMenuItem>
    {/if}
  </DropdownMenuContent>
</DropdownMenu>
