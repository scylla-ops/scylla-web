<script lang="ts">
  import { fade } from 'svelte/transition';
  import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
  import {
    routeParams,
    routePathname,
    routeTrail,
    type ShellContributions,
  } from '@scylla/core-sdk';
  import { EntityIcon, prefersReducedMotion, type EntityIconProps } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { Skeleton, Tooltip, TooltipContent, TooltipTrigger } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import {
    breadcrumbsFor,
    currentIndex,
    trailFor,
    type TrailItem,
    type TrailSource,
  } from './breadcrumbs.ts';
  import { mergeParams } from '../shell-config.ts';
  import { SECTION_FADE_MS } from '../shell-motion.ts';

  interface Props {
    contributions: readonly ShellContributions[];
    /** Where the trail starts: the rail item of the URL and what the second sidebar selects. */
    source: TrailSource | undefined;
    /** False while the access policy is not ready: a skeleton shows in place of the trail. */
    ready: boolean;
  }

  let { contributions, source, ready }: Props = $props();

  const routeItems = $derived(
    breadcrumbsFor(
      routeTrail(),
      mergeParams([routeParams, ...contributions.map(shell => shell.breadcrumbParams)]),
      t,
    ),
  );
  const trail = $derived(source ? trailFor(source, routeItems, routePathname()) : []);
  const current = $derived(source ? currentIndex(source, trail) : -1);
  // A crumb that comes on a navigation fades in. A crumb that goes leaves at once: an exit
  // transition keeps it in the row and moves the others.
  const fadeMs = $derived(prefersReducedMotion() ? 0 : SECTION_FADE_MS);

  const LINK_CLASS =
    'rounded-sm text-muted-foreground outline-hidden transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none';
</script>

<!-- The 16 px box of the icon of an entity: a skeleton until the icon is known, thus the name does not move. -->
{#snippet entityIcon(props: EntityIconProps | undefined)}
  <span class="relative size-4 shrink-0" data-slot="breadcrumb-entity-icon">
    {#if props}
      <span class="absolute inset-0 flex" in:fade={{ duration: fadeMs }}>
        <EntityIcon {...props} size={16} />
      </span>
    {:else}
      <Skeleton class="absolute inset-0 size-4 rounded-[4px]" />
    {/if}
  </span>
{/snippet}

{#snippet label(item: TrailItem, isCurrent: boolean)}
  {#if item.entityIcon}
    {@render entityIcon(item.entityIcon())}
  {/if}
  <!-- A crumb with a tooltip has no `title`: the two would show together. -->
  <span
    class={cn('max-w-48 truncate', isCurrent ? 'min-w-0' : 'shrink-0')}
    title={item.tooltip === undefined ? item.label : undefined}>{item.label}</span
  >
{/snippet}

{#snippet textCrumb(item: TrailItem, isCurrent: boolean, props: Record<string, unknown> = {})}
  {#if isCurrent}
    <span
      {...props}
      tabindex={undefined}
      data-slot="breadcrumb-page"
      role="link"
      aria-disabled="true"
      aria-current="page"
      class="flex min-w-0 items-center gap-1.5 text-sm text-foreground"
    >
      {@render label(item, true)}
    </span>
  {:else}
    <a
      {...props}
      data-slot="breadcrumb-link"
      href={item.pathname}
      class={cn('flex items-center gap-1.5 text-sm', LINK_CLASS)}
    >
      {@render label(item, false)}
    </a>
  {/if}
{/snippet}

<!-- The icon root (a 24 px box, the glyph centered): its name is a tooltip and a `sr-only` text. -->
{#snippet rootCrumb(item: TrailItem & { icon: NonNullable<TrailItem['icon']> }, isCurrent: boolean)}
  <Tooltip ignoreNonKeyboardFocus>
    <TooltipTrigger>
      {#snippet child({ props })}
        {#if isCurrent}
          <span
            {...props}
            tabindex={undefined}
            data-slot="breadcrumb-page"
            role="link"
            aria-disabled="true"
            aria-current="page"
            class="-mx-1 flex size-6 items-center justify-center rounded-sm text-foreground"
          >
            <item.icon class="size-4" aria-hidden="true" />
            <span class="sr-only">{item.label}</span>
          </span>
        {:else}
          <a
            {...props}
            data-slot="breadcrumb-link"
            href={item.pathname}
            class={cn('-mx-1 flex size-6 items-center justify-center', LINK_CLASS)}
          >
            <item.icon class="size-4" aria-hidden="true" />
            <span class="sr-only">{item.label}</span>
          </a>
        {/if}
      {/snippet}
    </TooltipTrigger>
    <TooltipContent side="bottom">{item.label}</TooltipContent>
  </Tooltip>
{/snippet}

<!--
  One `{#if}` chain: a local transition plays only when its own block changes, and an `{:else if}`
  is a part of its `{#if}`. Thus the `nav` fades in after the skeleton, not at the first paint, and
  a crumb fades in only when it comes after the first paint of the trail.
-->
{#if !ready}
  <Skeleton class="h-4 w-32" />
{:else if trail.length > 0}
  <!--
    Too narrow for the crumbs before the current one: they go out at the left edge, in a fade. The
    current crumb is at most as wide as the bar (`100cqw` of the `nav`), so it never goes out.
  -->
  <nav
    in:fade={{ duration: fadeMs }}
    aria-label="breadcrumb"
    data-slot="breadcrumb"
    class="@container -my-1 -ml-3 flex justify-end overflow-x-clip py-1 pl-3 mask-l-from-[calc(100%-0.75rem)]"
  >
    <ol
      data-slot="breadcrumb-list"
      class="flex w-full min-w-min items-center gap-2 text-sm text-muted-foreground sm:gap-2.5"
    >
      <!--
        A crumb that stays (same link, same label) keeps its node and does not play. A crumb comes
        with the separator before it, thus the two fade in together. The first crumb (the root)
        has no separator: its separator is `hidden`, and the root never changes its place.
      -->
      {#each trail as item, index (`${item.kind} ${item.pathname} ${item.label}`)}
        {@const isCurrent = index === current}
        <li
          in:fade={{ duration: fadeMs }}
          data-slot="breadcrumb-separator"
          role="presentation"
          aria-hidden="true"
          class={cn('shrink-0', index === 0 && 'hidden')}
        >
          <ChevronRightIcon class="h-4 w-4 text-muted-foreground" />
        </li>
        <li
          in:fade={{ duration: fadeMs }}
          data-slot="breadcrumb-item"
          class={cn('flex items-center', isCurrent ? 'max-w-[100cqw] min-w-0' : 'shrink-0')}
        >
          {#if item.kind === 'root' && item.icon}
            {@render rootCrumb({ ...item, icon: item.icon }, isCurrent)}
          {:else if item.tooltip !== undefined}
            <Tooltip ignoreNonKeyboardFocus>
              <TooltipTrigger>
                {#snippet child({ props })}
                  {@render textCrumb(item, isCurrent, props)}
                {/snippet}
              </TooltipTrigger>
              <TooltipContent side="bottom">{item.tooltip}</TooltipContent>
            </Tooltip>
          {:else}
            {@render textCrumb(item, isCurrent)}
          {/if}
        </li>
      {/each}
    </ol>
  </nav>
{/if}
