<script lang="ts">
  import ClockIcon from '@lucide/svelte/icons/clock';
  import PowerIcon from '@lucide/svelte/icons/power';
  import WebhookIcon from '@lucide/svelte/icons/webhook';
  import { CARD_LAYOUT_WIDTH_PX } from '@scylla/ui';
  import { Card, CardContent } from '@scylla/ui/primitives';
  import { createCompactContainer } from '@scylla/ui/state';
  import { formatDateTime, NO_VALUE } from '@shared/utils/date-utils.ts';
  import { t } from '@scylla/ui/i18n';
  import type { TriggerEntity } from '@base/features/triggers/domain/entities/trigger.entity.ts';
  import { triggersMessages } from '@base/features/triggers/presentation/messages/triggers.messages.ts';

  interface Props {
    triggers: TriggerEntity[];
  }

  let { triggers }: Props = $props();

  /** One line in a narrow box, as the list of the runners: the cards would push the triggers down. */
  const layout = createCompactContainer(CARD_LAYOUT_WIDTH_PX);

  const enabledCount = $derived(triggers.filter(trigger => trigger.enabled).length);
  const webhookCount = $derived(
    triggers.filter(trigger => trigger.source.kind === 'webhook').length,
  );
  const nextFire = $derived(
    triggers
      .filter(
        trigger =>
          trigger.enabled && trigger.source.kind === 'cron' && !!trigger.nextFireAt,
      )
      .map(trigger => trigger.nextFireAt as string)
      .sort((left, right) => left.localeCompare(right))[0],
  );
</script>

<div {@attach layout.measure}>
  {#if layout.isCompact}
    <p class="text-xs text-muted-foreground" data-part="triggers-summary">
      {t(triggersMessages.enabledOf(enabledCount, triggers.length))}
      {#if nextFire}· {t(triggersMessages.nextRunOn(formatDateTime(nextFire)))}{/if}
      · {t(triggersMessages.webhookEndpointCount(webhookCount))}
    </p>
  {:else}
    <div class="grid grid-cols-3 gap-4">
      <Card class="rounded-2xl border-primary/20 bg-primary/5 py-3">
        <CardContent class="flex items-center gap-3">
          <PowerIcon class="size-4 text-primary" />
          <div>
            <p class="text-2xl font-semibold tracking-tight">{enabledCount}/{triggers.length}</p>
            <p class="text-xs text-muted-foreground">{t(triggersMessages.enabledLabel(enabledCount))}</p>
          </div>
        </CardContent>
      </Card>

      <Card class="rounded-2xl border-info/30 bg-info/5 py-3">
        <CardContent class="h-full w-full flex items-center gap-3">
          <ClockIcon class="size-4 text-info" />
          <div>
            <p class="text-sm font-semibold tracking-tight">
              {nextFire ? formatDateTime(nextFire) : NO_VALUE}
            </p>
            <p class="text-xs text-muted-foreground">{t(triggersMessages.nextScheduledRun)}</p>
          </div>
        </CardContent>
      </Card>

      <Card class="rounded-2xl border-success/30 bg-success/5 py-3">
        <CardContent class="flex items-center gap-3">
          <WebhookIcon class="size-4 text-success" />
          <div>
            <p class="text-2xl font-semibold tracking-tight">{webhookCount}</p>
            <p class="text-xs text-muted-foreground">{t(triggersMessages.webhookEndpoints(webhookCount))}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  {/if}
</div>
