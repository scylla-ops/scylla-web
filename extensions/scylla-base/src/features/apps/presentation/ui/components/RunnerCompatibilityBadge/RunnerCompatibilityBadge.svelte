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
    variant="outline"
    class="items-center justify-center gap-1 border-warning/60 bg-warning/10 text-foreground"
    title={t(messages.updateNeededHint)}
  >
    <TriangleAlertIcon class="text-warning" aria-hidden="true" />
    {t(messages.updateNeeded)}
  </Badge>
{:else if runner.compatibility === 'unsupported'}
  <Badge
    variant="destructive"
    class="items-center justify-center gap-1"
    title={t(messages.incompatibleHint)}
  >
    <TriangleAlertIcon aria-hidden="true" />
    {t(messages.incompatible)}
  </Badge>
{/if}
