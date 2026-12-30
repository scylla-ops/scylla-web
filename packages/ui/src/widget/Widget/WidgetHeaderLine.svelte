<script lang="ts">
  import type { Snippet } from 'svelte';
  import { cn } from '../../utils/index.ts';

  interface Props {
    /** The icon and the title: they take the room that they need first. */
    lead: Snippet;
    /** A short text after the title. It takes the room that the two others leave. */
    meta?: string;
    /** The right end of the line: a count, a state, the legend of a chart. */
    aside?: Snippet;
    /** A control at the end of the line. It always shows: a long title is cut, not the control. */
    action?: Snippet;
    /** The height of the line, e.g. `h-5`. */
    height?: string;
    /** An aside with no room goes under the title. Without it, the aside goes away. */
    wraps?: boolean;
  }

  let { lead, meta, aside, action, height = 'h-5', wraps = false }: Props = $props();
</script>

<!--
  A part that has no room goes away whole: it wraps to a second line, which the clip hides. A screen
  reader still reads it. Thus a control goes in `action`, not in an aside that can go away.
-->
{#snippet line()}
<div
  data-slot="widget-header-line"
  class={cn(
    'flex w-full min-w-0 flex-wrap content-start items-center gap-x-2',
    // The margin keeps the focus ring of a link whole.
    wraps ? 'gap-y-1' : cn('gap-y-4 overflow-clip [overflow-clip-margin:4px]', height),
  )}
>
  <div class={cn('flex max-w-full min-w-0 items-center gap-2', height)}>{@render lead()}</div>
  <!-- The empty first item takes the first line: a text that is too long goes to the second one. -->
  <div
    class={cn(
      "flex min-w-0 flex-1 basis-0 flex-wrap content-start items-center overflow-clip before:h-full before:content-['']",
      height,
    )}
  >
    {#if meta}<span class="text-xs whitespace-nowrap text-muted-foreground">{meta}</span>{/if}
  </div>
  {#if aside}
    <div
      data-part={wraps ? 'widget-legend' : 'widget-aside'}
      class={cn(
        'flex max-w-full items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground',
        wraps && 'flex-wrap gap-x-3 gap-y-0.5',
      )}
    >
      {@render aside()}
    </div>
  {/if}
</div>
{/snippet}

{#if action}
  <div class="flex w-full min-w-0 items-center gap-2">
    <div class="min-w-0 flex-1">{@render line()}</div>
    <div data-part="widget-action" class="flex shrink-0 items-center gap-2 text-xs whitespace-nowrap">
      {@render action()}
    </div>
  </div>
{:else}
  {@render line()}
{/if}
