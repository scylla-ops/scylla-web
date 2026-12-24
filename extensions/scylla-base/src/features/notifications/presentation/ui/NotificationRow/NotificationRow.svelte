<script lang="ts">
  import ArchiveRestoreIcon from '@lucide/svelte/icons/archive-restore';
  import CheckIcon from '@lucide/svelte/icons/check';
  import MailIcon from '@lucide/svelte/icons/mail';
  import MailOpenIcon from '@lucide/svelte/icons/mail-open';
  import { navigateTo } from '@platform/context';
  import { createMutation } from '@scylla/core-sdk';
  import { t } from '@scylla/ui/i18n';
  import { Button, Checkbox } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import type { CustomIcon } from '@shared/domain/structs/custom-icon.struct.ts';
  import { getRelativeTime } from '@shared/utils/date-utils.ts';
  import type { NotificationEntity } from '../../../domain/entities/notification.entity.ts';
  import { notificationMessages as messages } from '../../messages/notifications.messages.ts';
  import { notificationMutations } from '../../notifications.queries.ts';
  import { viewOfRow } from '../../presenters/kind-views.ts';
  import { rowMark } from '../../presenters/row-mark.presenter.ts';
  import InvitationBody from './InvitationBody.svelte';
  import NotificationMark from './NotificationMark.svelte';

  interface Props {
    row: NotificationEntity;
    /** The active workspace, or `null` outside a workspace. */
    slug: string | null;
    onNavigate?: () => void;
    /** In the panel: no read toggle and no reason. A click on the row marks it as read. */
    compact?: boolean;
    /** On the full page: the checkbox of the row. */
    selected?: boolean;
    onToggleSelect?: () => void;
    /** On the full page: the row that the keys act on. */
    active?: boolean;
    /** The workspaces of the reader: their icons for a row that comes with none. */
    workspaces?: readonly { id: string; icon?: CustomIcon }[];
  }

  let {
    row,
    slug,
    onNavigate,
    compact = false,
    selected = false,
    onToggleSelect,
    active = false,
    workspaces = [],
  }: Props = $props();

  const id = $props.id();
  const view = $derived(viewOfRow(row, slug));
  const mark = $derived(rowMark(row, workspaces));
  const markRead = createMutation(() => notificationMutations.markRead());
  const setDone = createMutation(() => notificationMutations.setDone());

  const toggleRead = () => markRead.mutate({ ids: [row.id], read: !row.read });
  const toggleDone = () => setDone.mutate({ ids: [row.id], done: !row.done });

  const open = (event: MouseEvent) => {
    if (!view.href) return;
    event.preventDefault();
    if (!row.read && !row.needsAction) markRead.mutate({ ids: [row.id], read: true });
    navigateTo(view.href);
    onNavigate?.();
  };

  const ACTION = 'size-6 text-muted-foreground hover:text-foreground';
  // The link or the button of the row has the size of the row, whatever the height of its texts: a
  // scroller then brings the whole row into view for the keyboard. The actions stay above it.
  const COVER =
    'absolute inset-0 rounded-lg outline-hidden focus-visible:ring-2 focus-visible:ring-ring';
  const covered = $derived(!!view.href || (!row.read && !row.needsAction));
  const title = $derived(cn('text-sm', !row.read && 'font-medium'));
</script>

<li data-testid="notification-row" data-active={active || undefined} class="flex items-center gap-2">
  {#if onToggleSelect}
    <Checkbox
      class="shrink-0"
      checked={selected}
      onCheckedChange={onToggleSelect}
      aria-label={t(messages.select)}
    />
  {/if}
  <div
    class={cn(
      'group relative flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-2 hover:bg-accent',
      active && 'bg-accent ring-1 ring-ring',
    )}
  >
    <span
      class={cn('size-2 shrink-0 rounded-full', row.read ? 'bg-transparent' : 'bg-primary')}
      aria-hidden="true"
    ></span>
    <NotificationMark {mark} icon={view.icon} surface={compact ? 'popover' : 'background'} />
    {#if mark.workspace}<span class="sr-only">{mark.workspace.name}</span>{/if}
    <div class="min-w-0 flex-1">
      {#if row.invitation && row.kind === 'invitation.received'}
        <InvitationBody
          {row}
          invitation={row.invitation}
          workspaceIcon={mark.workspace?.icon}
          {slug}
          {onNavigate}
        />
      {:else}
        <!-- The title names the control that covers the row: a screen reader reads it one time. -->
        <p id="{id}-title" class={title} aria-hidden={covered || undefined}>{view.text}</p>
        {#if view.href}
          <a href={view.href} onclick={open} class={COVER} aria-labelledby="{id}-title"></a>
        {:else if covered}
          <button
            type="button"
            class={cn(COVER, 'cursor-pointer')}
            aria-labelledby="{id}-title"
            onclick={toggleRead}
          ></button>
        {/if}
        {#if row.occurrences > 1}
          <span class="text-xs text-muted-foreground">{t(messages.occurrences(row.occurrences))}</span>
        {/if}
        {#if view.detail}
          <p class="text-xs text-muted-foreground">{view.detail}</p>
        {/if}
        {#if view.reason && !compact}
          <p class="text-xs text-muted-foreground">{view.reason}</p>
        {/if}
      {/if}
    </div>
    <!-- With a mouse, the actions take the cell of the time. A touch has no hover: both show. -->
    <div class="grid shrink-0 content-center items-center justify-items-end gap-1 pointer-fine:*:col-start-1 pointer-fine:*:row-start-1">
      <time
        class="text-xs text-muted-foreground pointer-fine:group-focus-within:invisible pointer-fine:group-hover:invisible"
        datetime={row.lastAt}
      >
        {getRelativeTime(row.lastAt)}
      </time>
      <div
        class="relative z-10 flex gap-0.5 pointer-fine:-my-1 pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100"
      >
        {#if !compact && !row.needsAction}
          <Button
            variant="ghost"
            size="icon"
            class={ACTION}
            aria-label={t(row.read ? messages.markUnread : messages.markRead)}
            data-hint={t(row.read ? messages.markUnread : messages.markRead)}
            onclick={toggleRead}
          >
            {#if row.read}
              <MailIcon class="size-3.5" aria-hidden="true" />
            {:else}
              <MailOpenIcon class="size-3.5" aria-hidden="true" />
            {/if}
          </Button>
        {/if}
        <Button
          variant="ghost"
          size="icon"
          class={ACTION}
          aria-label={t(row.done ? messages.putBack : messages.markDone)}
          data-hint={t(row.done ? messages.putBack : messages.markDone)}
          onclick={toggleDone}
        >
          {#if row.done}
            <ArchiveRestoreIcon class="size-3.5" aria-hidden="true" />
          {:else}
            <CheckIcon class="size-3.5" aria-hidden="true" />
          {/if}
        </Button>
      </div>
    </div>
  </div>
</li>
