<script lang="ts">
  import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw';
  import WifiOffIcon from '@lucide/svelte/icons/wifi-off';
  import { StatusShape } from '@scylla/ui';
  import { Button } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { loadFailureMessages } from '@shared/presentation/messages/load-failure.messages.ts';
  import { blueprintMessages } from '@base/features/pipeline/presentation/messages/blueprint.messages.ts';

  interface Props {
    offline?: boolean;
    /** The reason of the server. */
    message?: string;
    onRetry: () => void;
  }

  let { offline = false, message, onRetry }: Props = $props();

  const title = $derived(t(offline ? loadFailureMessages.offline : blueprintMessages.loadFailed));
</script>

<!-- The four dots of the logo in the failed form, as for a job. With no network, nothing failed: the
  tile of `ErrorState`. The title says it in words. -->
<div class="pointer-events-auto flex flex-col items-center gap-2 text-center">
  <div aria-hidden="true">
    {#if offline}
      <span class="flex size-8 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <WifiOffIcon class="size-4" />
      </span>
    {:else}
      <StatusShape state="failed" label={title} />
    {/if}
  </div>
  <h2 class={cn('mt-1 text-base', !offline && 'text-destructive')}>{title}</h2>
  <p class="text-sm text-muted-foreground">
    {offline ? t(loadFailureMessages.offlineHint) : message}
  </p>
  {#if !offline}
  <Button variant="outline" size="sm" class="mt-1" onclick={onRetry}>
    <RotateCcwIcon />
    {t(blueprintMessages.retry)}
  </Button>
  {/if}
</div>
