<script lang="ts">
  import { fade } from 'svelte/transition';
  import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
  import EllipsisIcon from '@lucide/svelte/icons/ellipsis';
  import LinkIcon from '@lucide/svelte/icons/link';
  import {
    routeParams,
    routePathname,
    routeTrail,
    type ShellContributions,
  } from '@scylla/core-sdk';
  import {
    EntityIcon,
    prefersReducedMotion,
    shareLink,
    ShareLinkButton,
    shareLinkLabel,
    type EntityIconProps,
  } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
    Skeleton,
    Tooltip,
    TooltipContent,
    TooltipTrigger,
  } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import {
    breadcrumbsFor,
    currentIndex,
    trailFor,
    type TrailItem,
    type TrailSource,
  } from './breadcrumbs.ts';
  import { trailItemKey } from './trail-fold.ts';
  import { keepFoldFocus, measureTrailFold } from './trail-fold.attachments.svelte.ts';
  import { createTrailFold } from './trail-fold.state.svelte.ts';
  import { mergeParams } from '../shell-config.ts';
  import { shellMessages } from '../shell.messages.ts';
  import { SECTION_FADE_MS } from '../shell-motion.ts';

  interface Props {
    contributions: readonly ShellContributions[];
    /** Where the trail starts: the rail item of the URL and what the second sidebar selects. */
    source: TrailSource | undefined;
    /** False while the access policy is not ready: a skeleton shows in place of the trail. */
    ready: boolean;
    /** "Copy link" of the page, after the trail. `url`: see `ShareLinkButton`. */
    share?: { url?: () => string | null; hint?: string };
    /** With more than two levels, "Copy link" goes into the fold menu: the trail has its room. */
    phone?: boolean;
  }

  let { contributions, source, ready, share, phone = false }: Props = $props();

  const routeItems = $derived(
    breadcrumbsFor(
      routeTrail(),
      mergeParams([routeParams, ...contributions.map(shell => shell.breadcrumbParams)]),
      t,
    ),
  );
  const trail = $derived(source ? trailFor(source, routeItems, routePathname()) : []);
  const current = $derived(source ? currentIndex(source, trail) : -1);
  // By the count of the levels, not by the measure: a button that moves by the measure changes it.
  const shareInMenu = $derived(!!share && phone && ready && trail.length > 2);
  // A crumb that comes on a navigation fades in. A crumb that goes leaves at once: an exit
  // transition keeps it in the row and moves the others.
  const fadeMs = $derived(prefersReducedMotion() ? 0 : SECTION_FADE_MS);
  // The crumbs that do not fit go into the fold button (T6).
  const fold = createTrailFold(
    () => trail,
    () => fadeMs,
  );

  const shareUrl = () => (share?.url ? share.url() : window.location.href);
  const copyLink = () => {
    const url = shareUrl();
    if (url !== null) void shareLink(url, share?.hint);
  };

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

<!-- `measure`: the hidden copy of the row, with an empty box in place of the icon of the entity. -->
{#snippet label(item: TrailItem, isCurrent: boolean, measure = false)}
  {#if item.entityIcon && measure}
    <span class="size-4 shrink-0"></span>
  {:else if item.entityIcon}
    {@render entityIcon(item.entityIcon())}
  {/if}
  <!-- A crumb with a tooltip has no `title`: the two would show together. -->
  <span
    class={cn('max-w-48 truncate', isCurrent ? 'min-w-0' : 'shrink-0')}
    data-hint={item.tooltip === undefined ? item.label : undefined}>{item.label}</span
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
  {:else if item.locked}
    <span {...props} data-slot="breadcrumb-text" class="flex items-center gap-1.5 text-sm">
      {@render label(item, false)}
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

{#snippet foldLabel(item: TrailItem)}
  {#if item.kind === 'root' && item.icon}
    <item.icon class="size-4" aria-hidden="true" />
    <span class="max-w-48 truncate">{item.label}</span>
  {:else}
    {@render label(item, false)}
  {/if}
{/snippet}

<!--
  The fold button (T6): a menu of the hidden levels, in path order, each a link. When the row is
  the button alone, the current level is the last item: `aria-current="page"`, not a link.
-->
{#snippet foldMenu(items: readonly TrailItem[])}
  <DropdownMenu>
    <DropdownMenuTrigger
      data-slot="breadcrumb-fold"
      class="-mx-1 flex size-6 items-center justify-center rounded-md text-muted-foreground outline-hidden transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent data-[state=open]:text-foreground motion-reduce:transition-none"
    >
      <EllipsisIcon class="size-4" aria-hidden="true" />
      <span class="sr-only">{t(shellMessages.showHiddenLevels)}</span>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start">
      {#each items as item (trailItemKey(item))}
        <DropdownMenuItem>
          {#snippet child({ props })}
            {#if item === trail[current]}
              <span {...props} data-slot="breadcrumb-fold-page" aria-current="page">
                {@render foldLabel(item)}
              </span>
            {:else if item.locked}
              <span {...props} data-slot="breadcrumb-fold-text" aria-disabled="true">
                {@render foldLabel(item)}
              </span>
            {:else}
              <a {...props} href={item.pathname} data-slot="breadcrumb-fold-link">
                {@render foldLabel(item)}
              </a>
            {/if}
          {/snippet}
        </DropdownMenuItem>
      {/each}
      {#if shareInMenu && shareUrl() !== null}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={copyLink}>
          <LinkIcon class="size-4" aria-hidden="true" />
          {shareLinkLabel()}
        </DropdownMenuItem>
      {/if}
    </DropdownMenuContent>
  </DropdownMenu>
{/snippet}

<!--
  One `{#if}` chain: a local transition plays only when its own block changes, and an `{:else if}`
  is a part of its `{#if}`. Thus the `nav` fades in after the skeleton, not at the first paint, and
  a crumb fades in only when it comes after the first paint of the trail.
-->
<div class="min-w-6 flex-1">
  {#if !ready}
    <Skeleton class="h-4 w-32" />
  {:else if trail.length > 0}
    <!--
      One line, always in the bar (T6): the crumbs that do not fit go into the fold button, and when
      no step fits, the current crumb is cut at its end (`min-w-0`, `truncate`), or the row is the
      button alone. The padding keeps room for the focus ring of the first crumb.
    -->
    <nav
      in:fade={{ duration: fadeMs }}
      aria-label="breadcrumb"
      data-slot="breadcrumb"
      class="relative -my-1 -ml-3 flex overflow-x-clip py-1 pl-3"
      {@attach measureTrailFold(() => ({
        trail,
        root: trail[0]?.kind === 'root',
        always: shareInMenu,
        onFold: fold.set,
      }))}
    >
      <ol
        data-slot="breadcrumb-list"
        class="flex w-full items-center gap-2 text-sm text-muted-foreground sm:gap-2.5"
      >
        <!--
          A crumb that stays (same link, same label) keeps its node and does not play. A crumb comes
          with the separator before it, thus the two fade in together. The first item has no
          separator: its separator is `hidden`, and the first item never changes its place.
        -->
        {#each fold.entries as entry, position (entry.key)}
          <li
            in:fade={{ duration: fold.introMs }}
            data-slot="breadcrumb-separator"
            role="presentation"
            aria-hidden="true"
            class={cn('shrink-0', position === 0 && 'hidden')}
          >
            <ChevronRightIcon class="h-4 w-4 text-muted-foreground" />
          </li>
          <!-- One `li` for the two kinds: a local transition plays only when its own block changes. -->
          <li
            in:fade={{ duration: fold.introMs }}
            data-slot={entry.kind === 'fold' ? 'breadcrumb-ellipsis' : 'breadcrumb-item'}
            class={cn(
              'flex items-center',
              entry.kind === 'crumb' && entry.index === current ? 'min-w-0' : 'shrink-0',
            )}
          >
            {#if entry.kind === 'fold'}
              <span class="contents" {@attach keepFoldFocus(() => entry.items[0])}>
                {@render foldMenu(entry.items)}
              </span>
            {:else}
              {@const item = entry.item}
              {@const isCurrent = entry.index === current}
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
            {/if}
          </li>
        {/each}
      </ol>
      <!--
        The full row, hidden, with no link and no motion: it gives the width of each crumb, of a
        separator and of the fold button. Out of the accessibility tree and of the tab order.
      -->
      <ol
        data-slot="breadcrumb-measure"
        aria-hidden="true"
        inert
        class="invisible absolute top-0 left-0 flex w-max items-center gap-2 text-sm sm:gap-2.5"
      >
        <li data-measure="separator" class="shrink-0">
          <ChevronRightIcon class="h-4 w-4" />
        </li>
        <li data-measure="fold" class="flex shrink-0 items-center">
          <span class="-mx-1 size-6"></span>
        </li>
        {#each trail as item (trailItemKey(item))}
          <li data-measure="crumb" class="flex shrink-0 items-center">
            {#if item.kind === 'root' && item.icon}
              <span class="-mx-1 size-6"></span>
            {:else}
              <span class="flex items-center gap-1.5">{@render label(item, false, true)}</span>
            {/if}
          </li>
        {/each}
      </ol>
    </nav>
  {/if}
</div>
{#if share && !shareInMenu}
  <ShareLinkButton url={share.url} hint={share.hint} />
{/if}
