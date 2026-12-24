<script lang="ts">
  import type { Snippet } from 'svelte';
  import CircleAlertIcon from '@lucide/svelte/icons/circle-alert';
  import LoaderCircleIcon from '@lucide/svelte/icons/loader-circle';
  import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
  import WifiOffIcon from '@lucide/svelte/icons/wifi-off';
  import StableLabel from '../../controls/StableLabel/StableLabel.svelte';
  import { t } from '../../i18n/lingui.adapter.svelte.ts';
  import { enter } from '../../motion/enter.ts';
  import { Button } from '../../primitives/index.ts';
  import { cn } from '../../utils/index.ts';
  import { errorStateMessages } from './error-state.messages.ts';

  interface Props {
    title?: string;
    message?: string;
    /** `compact` in a container that has its own frame: a card, a table body, a panel. */
    size?: 'default' | 'compact';
    /** Shows "Try again". Set it only when a new try can give another answer (a query in error). */
    onRetry?: () => void;
    /**
     * The new try runs: the button shows a spinner, keeps its size and its focus, and a click does
     * nothing (`aria-disabled`).
     */
    retrying?: boolean;
    /** The network is off: nothing failed, so the tile is grey, with the icon of no network. */
    offline?: boolean;
    /** Under the action: a detail of the error, or another way out. */
    children?: Snippet;
    class?: string;
  }

  let {
    title,
    message,
    size = 'default',
    onRetry,
    retrying = false,
    offline = false,
    children,
    class: className,
  }: Props = $props();

  const compact = $derived(size === 'compact');

  // While the retry runs, the texts of the failure stay: the page makes them from `query.error`,
  // which is empty until the new try settles.
  let held: { title?: string; message?: string; offline: boolean } | undefined;
  const texts = $derived.by(() => {
    if (!retrying || !held) held = { title, message, offline };
    return held;
  });
</script>

<!-- The anatomy of `EmptyState`, with the tone of an error on the tile only. -->
<div
  in:enter
  role="alert"
  data-slot="error-state"
  data-size={size}
  class={cn(
    'flex flex-col items-center text-center',
    compact ? 'gap-1 px-4 py-6' : 'h-full min-h-72 justify-center gap-3 p-8',
    className,
  )}
>
  <span
    class={cn(
      'flex items-center justify-center rounded-full',
      texts.offline ? 'bg-muted text-muted-foreground' : 'bg-destructive-subtle text-destructive',
      compact ? 'mb-1 size-8' : 'size-12',
    )}
    aria-hidden="true"
  >
    {#if texts.offline}
      <WifiOffIcon class={compact ? 'size-4' : 'size-5'} />
    {:else}
      <CircleAlertIcon class={compact ? 'size-4' : 'size-5'} />
    {/if}
  </span>
  {#if compact}
    <h3 class="text-base leading-5">{texts.title ?? t(errorStateMessages.title)}</h3>
  {:else}
    <h2 class="text-xl">{texts.title ?? t(errorStateMessages.title)}</h2>
  {/if}
  <p class={cn('text-sm text-muted-foreground', compact ? 'max-w-sm' : 'max-w-md')}>
    {texts.message ?? t(errorStateMessages.message)}
  </p>
  {#if onRetry}
    <!-- While the retry runs, one spinner in the center of the button: the icon and the label
      keep their room, the label stays the name of the button. -->
    <!-- `type`: in a form, a button with no type sends the form. -->
    <Button
      type="button"
      variant="outline"
      size={compact ? 'sm' : 'default'}
      class={cn('relative', compact && 'mt-2')}
      pending={retrying}
      onclick={() => onRetry?.()}
      data-part="error-state-action"
    >
      <RotateCwIcon class={cn('size-4', retrying && 'invisible')} aria-hidden="true" />
      <StableLabel text={t(errorStateMessages.tryAgain)} class={cn(retrying && 'opacity-0')} />
      {#if retrying}
        <LoaderCircleIcon
          class="absolute inset-0 m-auto size-4 animate-spin"
          aria-hidden="true"
          data-part="error-state-spinner"
        />
      {/if}
    </Button>
  {/if}
  {@render children?.()}
</div>
