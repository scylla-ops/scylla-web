<script lang="ts">
  import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
  import { Badge } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import type { AppEntity } from '@base/features/apps/domain/entities/app.entity.ts';
  import { runnersListMessages as messages } from '@base/features/apps/presentation/messages/runners-list.messages.ts';

  let { runner }: { runner: Pick<AppEntity, 'compatibility'> } = $props();
</script>

<!-- An outdated runner runs only some jobs; the server refuses an unsupported one. -->
{#if runner.compatibility === 'outdated'}
  <Badge
    variant="tint"
    tone="warning"
    data-hint={t(messages.updateNeededHint)}
  >
    <TriangleAlertIcon aria-hidden="true" />
    {t(messages.updateNeeded)}
    <span class="sr-only">{t(messages.updateNeededHint)}</span>
  </Badge>
{:else if runner.compatibility === 'unsupported'}
  <Badge
    variant="destructive"
    data-hint={t(messages.incompatibleHint)}
  >
    <TriangleAlertIcon aria-hidden="true" />
    {t(messages.incompatible)}
    <span class="sr-only">{t(messages.incompatibleHint)}</span>
  </Badge>
{/if}
