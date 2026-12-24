<script lang="ts">
  import { StatusShape, type StatusState } from '@scylla/ui';
  import { Tooltip, TooltipContent, TooltipTrigger } from '@scylla/ui/primitives';
  import { formatDateTime, getRelativeTime } from '@shared/utils/date-utils.ts';
  import { t } from '@scylla/ui/i18n';
  import type { TriggerEntity } from '@base/features/triggers/domain/entities/trigger.entity.ts';
  import { triggersMessages } from '@base/features/triggers/presentation/messages/triggers.messages.ts';
  import { skipReasonText } from '@base/features/triggers/presentation/presenters/fire-reason.presenter.ts';

  interface Props {
    trigger: TriggerEntity;
  }

  let { trigger }: Props = $props();

  const result = $derived(trigger.lastResult);
  const hasFired = $derived(!!result || !!trigger.lastFiredAt);
</script>

{#snippet outcome(state: StatusState, label: string, reason?: string)}
  <span class="inline-flex items-center gap-1.5 text-xs" data-hint={reason}>
    <StatusShape {state} {label} size={20} />
    <span aria-hidden="true">{label}</span>
    {#if reason}<span class="sr-only">{reason}</span>{/if}
  </span>
{/snippet}

{#snippet when(date: string, now?: number)}
  <time
    class="max-w-full truncate text-xs text-muted-foreground"
    datetime={date}
    data-hint={formatDateTime(date)}
  >
    {getRelativeTime(date, now)}
  </time>
{/snippet}

<!-- Last run, then when it was, the next fire of a schedule, or that the trigger is off. -->
<div class="flex max-w-full min-w-0 flex-col items-start">
  {#if !hasFired}
    {@render outcome('idle', t(triggersMessages.neverFired))}
  {:else if result?.kind === 'failed'}
    {@render outcome('failed', t(triggersMessages.error), result.error)}
  {:else if result?.kind === 'succeeded'}
    {@render outcome('success', t(triggersMessages.ok))}
  {:else if result?.kind === 'skipped'}
    <!-- Not a failure: a delivery did not match the conditions, or a run of the cron still waited
         for a runner. The tooltip tells why. -->
    <Tooltip>
      <TooltipTrigger
        type="button"
        class="inline-flex cursor-default items-center gap-1.5 rounded-sm text-xs"
      >
        <StatusShape state="skipped" label={t(triggersMessages.skipped)} size={20} />
        <span aria-hidden="true">{t(triggersMessages.skipped)}</span>
      </TooltipTrigger>
      <TooltipContent><p>{skipReasonText(result.reason)}</p></TooltipContent>
    </Tooltip>
  {:else}
    <!-- An outcome arm newer than this build: do not claim success. -->
    {@render outcome('idle', t(triggersMessages.unknown))}
  {/if}

  {#if !trigger.enabled}
    <span
      class="max-w-full truncate text-xs text-muted-foreground"
      data-hint={trigger.source.kind === 'webhook' ? t(triggersMessages.disabledWebhook) : undefined}
    >
      {t(triggersMessages.disabled)}
      {#if trigger.source.kind === 'webhook'}
        <span class="sr-only">{t(triggersMessages.disabledWebhook)}</span>
      {/if}
    </span>
  {:else if trigger.source.kind === 'cron'}
    {#if trigger.nextFireAt}
      <!-- A next fire that is late is "now": "5 min. ago" reads as the last fire. -->
      {@render when(trigger.nextFireAt, Math.min(Date.now(), Date.parse(trigger.nextFireAt)))}
    {/if}
  {:else if trigger.lastFiredAt}
    {@render when(trigger.lastFiredAt)}
  {/if}
</div>
