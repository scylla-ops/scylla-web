<script lang="ts">
  import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw';
  import { StatusShape } from '@scylla/ui';
  import { Button } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { loadFailureMessages } from '@shared/presentation/messages/load-failure.messages.ts';
  import { blueprintMessages } from '@base/features/pipeline/presentation/messages/blueprint.messages.ts';

  interface Props {
    offline?: boolean;
    onRetry: () => void;
  }

  let { offline = false, onRetry }: Props = $props();

  const title = $derived(t(offline ? loadFailureMessages.offline : blueprintMessages.loadFailed));
</script>

<!-- The four dots of the logo in the failed form, as for a job. The title says it in words. -->
<div class="pointer-events-auto flex flex-col items-center gap-2 text-center">
  <div aria-hidden="true">
    <StatusShape state="failed" label={title} />
  </div>
  <h2 class="mt-1 text-base text-destructive">{title}</h2>
  <p class="text-sm text-muted-foreground">
    {t(offline ? loadFailureMessages.offlineHint : blueprintMessages.loadFailedHint)}
  </p>
  {#if !offline}
  <Button variant="outline" size="sm" class="mt-1" onclick={onRetry}>
    <RotateCcwIcon />
    {t(blueprintMessages.retry)}
  </Button>
  {/if}
</div>
