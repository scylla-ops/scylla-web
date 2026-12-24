<script lang="ts">
  import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
  import { Button } from '../../primitives/index.ts';
  import { t } from '../../i18n/lingui.adapter.svelte.ts';
  import { cn } from '../../utils/index.ts';
  import type { WidgetSize } from '../widget-size.ts';
  import type { WidgetStateAction, WidgetStateKind } from './widget-state.ts';
  import { widgetStateMessages } from './widget-state.messages.ts';
  import { WIDGET_STATE_APPEARANCES } from './widget-state.registry.ts';
  import WidgetStateSkeleton from './WidgetStateSkeleton.svelte';

  interface Props {
    state: WidgetStateKind;
    size: WidgetSize;
    /** Replaces the generic title of the state. */
    title?: string;
    /** Replaces the generic description of the state. */
    description?: string;
    /** In the size `xs`, only the narrow grid shows it, in the place of the icon. */
    action?: WidgetStateAction;
    retrySeconds?: number;
    /** For `error`: the server does not answer. Else the server answered with an error. */
    unreachable?: boolean;
    permission?: string;
    class?: string;
  }

  let { state, size, title, description, action, retrySeconds, unreachable = false, permission, class: className }: Props = $props();

  const errorText = (unanswered: boolean, seconds?: number): string => {
    if (seconds === undefined)
      return t(widgetStateMessages[unanswered ? 'unreachable' : 'errorDescription']);
    const time = `${seconds}\u00a0s`;
    return t(widgetStateMessages[unanswered ? 'unreachableRetryIn' : 'errorRetryIn'](time));
  };

  const fallback = $derived(
    state === 'error'
      ? errorText(unreachable, retrySeconds)
      : state === 'locked' && permission
        ? t(widgetStateMessages.lockedNeeds(permission))
        : undefined,
  );

  const compact = $derived(size === 'xs');
  // One column of the narrow grid (a phone) has room for the title and the button alone.
  const oneColumn = $derived(size === 'xs' || size === 's');
  // In the size `xs` of the narrow grid, the retry is an icon beside the title. Another action says
  // what is not there ("Add a runner"): it takes the line, and the title is for a screen reader.
  const iconAction = $derived(compact && state === 'error');
  const actionAlone = $derived(compact && !!action && state !== 'error');
  const ActionIcon = $derived(action?.icon ?? RotateCwIcon);
</script>

{#if state === 'loading'}
  <div
    role="status"
    data-slot="widget-state"
    data-state={state}
    class={cn('flex min-h-0 flex-1 flex-col', className)}
  >
    <span class="sr-only">{t(widgetStateMessages.loading)}</span>
    <WidgetStateSkeleton {size} />
  </div>
{:else}
  {@const appearance = WIDGET_STATE_APPEARANCES[state]}
  {@const Icon = appearance.icon}
  <div
    data-slot="widget-state"
    data-state={state}
    class={cn(
      'flex min-h-0 min-w-0 flex-1',
      compact ? 'items-center gap-2.5' : 'flex-col items-center justify-center gap-1 text-center',
      className,
    )}
  >
    <span
      aria-hidden="true"
      class={cn(
        'flex shrink-0 items-center justify-center rounded-full',
        compact ? 'size-6' : 'mb-1 size-8',
        // The size `m` has the legend of its chart over the state.
        size !== 'l' && '@max-3xl:hidden',
        appearance.tone,
      )}
    >
      <Icon class={compact ? 'size-3.5' : 'size-4'} />
    </span>
    <div class={cn(
        'min-w-0',
        compact ? 'flex flex-col @max-3xl:flex-1' : 'flex max-w-72 flex-col items-center',
        actionAlone && '@max-3xl:sr-only',
      )}>
      <p
        class={cn('font-medium', compact ? 'line-clamp-2 text-xs leading-4' : 'font-display text-base')}
        data-hint={compact ? (title ?? t(appearance.title)) : undefined}
      >
        {title ?? t(appearance.title)}
      </p>
      <p
        class={cn(
          'text-xs text-muted-foreground',
          // The size `xs` has no room for it at any width: the title has up to two lines there.
          compact ? 'sr-only' : 'line-clamp-3',
          oneColumn && '@max-3xl:sr-only',
        )}
      >
        {description ?? fallback ?? t(appearance.description)}
      </p>
    </div>
    {#if action}
      <Button
        variant="outline"
        size={iconAction ? 'icon-xs' : 'xs'}
        class={cn('max-w-full min-w-0', compact ? 'hidden @max-3xl:inline-flex' : 'mt-2', iconAction && 'shrink-0')}
        data-hint={action.label}
        aria-label={iconAction ? action.label : undefined}
        onclick={action.onSelect}
      >
        <ActionIcon aria-hidden="true" class={actionAlone ? 'hidden' : undefined} />
        {#if !iconAction}<span class="truncate">{action.label}</span>{/if}
      </Button>
    {/if}
  </div>
{/if}
