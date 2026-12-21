<script lang="ts">
  import { fade } from 'svelte/transition';
  import type { Component } from 'svelte';
  import { prefersReducedMotion } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import {
    SIDEBAR_FADE,
    SIDEBAR_MOTION,
    Skeleton,
    Tooltip,
    TooltipContent,
    TooltipTrigger,
  } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import { shellMessages } from '../shell.messages.ts';
  import { RAIL_END_STEP, RAIL_FOOTER_STEP, SECTION_FADE_MS } from '../shell-motion.ts';
  import type { Rail, RailItem } from '../structs/nav-section.struct.ts';
  import { animateTile } from './rail-tile.attachments.svelte.ts';

  interface Props {
    rail: Rail;
    selected: RailItem | undefined;
    ready: boolean;
    footers: readonly Component[];
    /** The first cell of the rail, e.g. the logo of the product. */
    brand?: Component;
    open: boolean;
    openWidth: number;
    onToggle: () => void;
    onOpenItem: (item: RailItem) => void;
    class?: string;
  }

  let {
    rail,
    selected,
    ready,
    footers,
    brand: Brand,
    open,
    openWidth,
    onToggle,
    onOpenItem,
    class: className,
  }: Props = $props();

  // No fade to the skeleton (the access goes back to not ready) and none with reduced motion.
  const fadeMs = $derived(ready && !prefersReducedMotion() ? SECTION_FADE_MS : 0);

  const rowWidth = cn(
    'w-8 transition-[width,color] group-data-[state=expanded]:w-full',
    SIDEBAR_MOTION,
    'motion-reduce:transition-none',
  );
  const cursor = $derived(open ? 'cursor-w-resize' : 'cursor-e-resize');
  const label = $derived(t(shellMessages.toggleSidebar));
</script>

<!-- `step` orders the label in the opening of the rail (`--rail-step` of `SIDEBAR_FADE`). -->
{#snippet row(item: RailItem, step: number)}
  {@const active = item.id === selected?.id}
  <!-- Only the content closes a tooltip that the pointer leaves, and the open rail has none. -->
  <Tooltip disabled={open} ignoreNonKeyboardFocus>
    <TooltipTrigger
      class={cn(
        'group/row relative isolate flex h-8 shrink-0 items-center gap-2 rounded-lg px-2 text-left text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring',
        rowWidth,
        'motion-reduce:transition-[color] motion-reduce:duration-150 motion-reduce:ease-out',
        active && 'text-sidebar-primary-foreground',
      )}
      aria-current={active ? 'page' : undefined}
      data-nav-url={item.pages[0]?.url}
      data-nav-group={item.group}
      onclick={() => onOpenItem(item)}
    >
      <!-- The hover stays under the new tile while it grows. -->
      <span
        aria-hidden="true"
        class={cn(
          'absolute inset-0 -z-10 rounded-lg bg-accent opacity-0 transition-opacity duration-150 ease-out',
          active ? 'delay-200' : 'group-hover/row:opacity-100 group-hover/row:duration-100',
        )}
      ></span>
      <span
        aria-hidden="true"
        data-slot="sidebar-rail-tile"
        class={cn('absolute inset-0 -z-10 rounded-lg bg-sidebar-primary', !active && 'opacity-0')}
        {@attach animateTile(() => active)}
      ></span>
      {#if item.icon}
        <item.icon class="size-4 shrink-0" />
      {/if}
      <!-- The label keeps its width of the open row (the list less the padding, the icon and the
           gap): the edge of the rail cuts it while the row moves, and only a longer title gets
           the ellipsis. Out of the row, it takes no pointer. -->
      <span
        class={cn(
          'pointer-events-none shrink-0 truncate',
          item.icon ? 'max-w-[calc(100cqw_-_2.5rem)]' : 'max-w-[calc(100cqw_-_1rem)]',
          SIDEBAR_FADE,
        )}
        style:--rail-step={step}
      >
        {item.title}
      </span>
    </TooltipTrigger>
    {#if !open}
      <TooltipContent side="right" sideOffset={12}>{item.title}</TooltipContent>
    {/if}
  </Tooltip>
{/snippet}

<nav
  data-sidebar="sidebar"
  data-slot="sidebar-rail-panel"
  data-state={open ? 'expanded' : 'collapsed'}
  data-collapsible={open ? '' : 'icon'}
  class={cn(
    'group border-r border-sidebar-border bg-rail text-sidebar-foreground transition-[width]',
    !open && 'w-14',
    SIDEBAR_MOTION,
    'motion-reduce:transition-none',
    className,
  )}
  style:width={open ? `${openWidth}px` : undefined}
>
  <div class="h-full overflow-hidden">
    <!-- The width of the open rail: the rows never reflow while the panel moves. -->
    <div class="flex h-full flex-col" style:width="{openWidth}px">
      <!-- On the line of the top bar (68 px), also with no brand and while the access loads:
           the rows stay at their place. It is not a part of the bar. -->
      <div data-slot="sidebar-brand" class="flex h-17 shrink-0 items-center px-3">
        {#if Brand}
          <Brand />
        {/if}
      </div>
      <div class="flex min-h-0 flex-1 flex-col px-3 pt-2 pb-3">
        <!-- The rows fade in after their skeleton, with the second sidebar and the crumbs. -->
        {#key ready}
          <div
            class="@container/rail relative -m-1 flex min-h-0 flex-col gap-2 overflow-x-hidden overflow-y-auto p-1"
            in:fade={{ duration: fadeMs }}
          >
            {#if ready}
              {#each rail.main as item, index (item.id)}
                {@render row(item, index + 1)}
              {/each}
            {:else}
              {#each [0, 1, 2, 3] as index (index)}
                <div class="flex h-8 w-8 shrink-0 items-center px-2">
                  <Skeleton class="size-4 rounded" />
                </div>
              {/each}
            {/if}
          </div>
        {/key}

        <!-- A shortcut for the pointer, away from the rows: the keyboard has the separator. -->
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
        <div
          data-slot="sidebar-rail-space"
          class={cn('-mx-3 mt-2 flex-1', cursor)}
          onclick={onToggle}
        ></div>

        {#if ready && rail.end.length > 0}
          <div class="@container/rail mt-2 flex flex-col gap-2" in:fade={{ duration: fadeMs }}>
            {#each rail.end as item (item.id)}
              {@render row(item, RAIL_END_STEP)}
            {/each}
          </div>
        {/if}

        {#if footers.length > 0}
          <div class={cn('mt-3 mb-2 border-t border-sidebar-border', rowWidth)}></div>
          <div
            data-slot="sidebar-rail-footers"
            class="@container/rail flex flex-col gap-2"
            style:--rail-step={RAIL_FOOTER_STEP}
          >
            {#each footers as Footer, index (index)}
              <Footer />
            {/each}
          </div>
        {/if}
      </div>
    </div>
  </div>

  <button
    type="button"
    data-slot="sidebar-rail-separator"
    class={cn(
      'absolute inset-y-0 -right-1.5 w-3 outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-inset',
      cursor,
    )}
    aria-label={label}
    aria-expanded={open}
    title={label}
    onclick={onToggle}
  ></button>
</nav>
