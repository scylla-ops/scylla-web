<script lang="ts">
  import CircleHelpIcon from '@lucide/svelte/icons/circle-help';
  import MonitorIcon from '@lucide/svelte/icons/monitor';
  import SmartphoneIcon from '@lucide/svelte/icons/smartphone';
  import TerminalIcon from '@lucide/svelte/icons/terminal';
  import { Badge, Button } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import type {
    UserSessionEntity,
  } from '@base/features/user/domain/entities/user-session.entity.ts';
  import { parseUserAgent } from '@base/features/user/presentation/presenters/user-agent.presenter.ts';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';
  import { sessionActivity, sessionTitle } from '@base/features/user/presentation/presenters/session-row.presenter.ts';

  interface Props {
    session: UserSessionEntity;
    /** The time the last activity is measured from, in milliseconds. */
    now: number;
    canRevoke: boolean;
    disabled?: boolean;
    onRevoke: (sessionId: string) => void;
  }

  let { session, now, canRevoke, disabled = false, onRevoke }: Props = $props();

  const ICONS = {
    desktop: MonitorIcon,
    mobile: SmartphoneIcon,
    api: TerminalIcon,
    unknown: CircleHelpIcon,
  };

  const device = $derived(parseUserAgent(session.userAgent));
  const title = $derived(sessionTitle(device));
  const activity = $derived(sessionActivity(device, session, now));
  const Icon = $derived(ICONS[device.kind]);
</script>

<div class="flex items-center gap-3 py-3 max-sm:flex-wrap" data-kind={device.kind}>
  <span
    aria-hidden="true"
    class="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
  >
    <Icon class="size-4" />
  </span>
  <div class="flex min-w-0 flex-1 flex-col gap-0.5 max-sm:basis-[calc(100%-3rem)]">
    <p class="flex min-w-0 flex-wrap items-center gap-2">
      <span class="min-w-0 text-sm font-semibold wrap-anywhere" data-hint={session.userAgent || undefined}>
        {title}
      </span>
      {#if session.current}
        <Badge>{t(userMessages.thisSession)}</Badge>
      {/if}
    </p>
    {#if activity}
      <p class="text-xs text-muted-foreground wrap-anywhere">{activity}</p>
    {/if}
  </div>
  {#if canRevoke && !session.current}
    <Button
      variant="outline"
      size="sm"
      class="max-sm:ml-12"
      {disabled}
      aria-label={t(userMessages.signOutSession(title))}
      onclick={() => onRevoke(session.id)}
    >
      {t(userMessages.signOut)}
    </Button>
  {/if}
</div>
