<script lang="ts" generics="TItem extends StatusBarItem">
  import type { Snippet } from 'svelte';
  import { Tooltip, TooltipContent, TooltipTrigger } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import { t } from '@scylla/ui/i18n';
  import { getStatusConfig } from '@shared/utils/status-config.ts';
  import type { StatusBarItem } from './status-bar.ts';
  import { statusBarMessages } from '@base/shared/presentation/messages/status-bar.messages.ts';

  interface Props {
    items: TItem[];
    /** The tooltip of every segment, with its item. Without it, no tooltips. */
    tooltip?: Snippet<[TItem]>;
    emptyLabel?: string;
    class?: string;
    /** A Tailwind height class. */
    height?: string;
  }

  let { items, tooltip, emptyLabel, class: className, height = 'h-6' }: Props = $props();

  type TriggerProps = Record<string, unknown> & { onclick?: (event: MouseEvent) => void };

  const segmentClass = (item: TItem) => {
    const config = getStatusConfig(item.status);
    return cn(
      'flex-1 min-w-[2px] max-w-full h-full rounded-sm transition-all duration-150 shrink focus-visible:relative focus-visible:z-10',
      config.barClassName,
      config.barHoverClassName,
      (tooltip || item.onSelect) && 'cursor-pointer',
    );
  };
</script>

<!-- A bar of colored segments, one per status (job history, node timelines). -->
{#snippet segment(item: TItem, trigger: TriggerProps = {})}
  {#if item.onSelect}
    <button
      type="button"
      aria-label={item.label}
      data-item-id={item.id}
      {...trigger}
      onclick={event => {
        // Call the trigger's handler too: it closes the tooltip on click.
        trigger.onclick?.(event);
        event.stopPropagation();
        item.onSelect?.();
      }}
      class={segmentClass(item)}
    ></button>
  {:else}
    <div {...trigger} data-item-id={item.id} class={segmentClass(item)}></div>
  {/if}
{/snippet}

{#if items.length === 0}
  <div class={cn('w-full flex items-center justify-center py-1', height)}>
    <span class="text-xs text-muted-foreground italic">
      {emptyLabel ?? t(statusBarMessages.empty)}
    </span>
  </div>
{:else}
  <!-- The row clips only a segment past its end. `-mx-1 px-1` and 8 px more width: room for the
       ring of the first and the last segment, and the segments keep their place. -->
  <div
    class={cn(
      '-mx-1 flex w-[calc(100%+0.5rem)] items-center gap-[1px] overflow-x-clip px-1 py-1',
      height,
      className,
    )}
  >
    {#each items as item (item.id)}
      {#if tooltip}
        <Tooltip delayDuration={100}>
          <TooltipTrigger>
            {#snippet child({ props })}
              {@render segment(item, props)}
            {/snippet}
          </TooltipTrigger>
          <TooltipContent
            side="top"
            class="text-xs text-popover-foreground border-border p-3 shadow-lg bg-popover"
          >
            {@render tooltip(item)}
          </TooltipContent>
        </Tooltip>
      {:else}
        {@render segment(item)}
      {/if}
    {/each}
  </div>
{/if}
