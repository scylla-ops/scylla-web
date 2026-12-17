<script lang="ts">
  import { onDestroy, untrack, type Component } from 'svelte';
  import { navigateTo, routePathname, type ShellContributions } from '@scylla/core-sdk';
  import { cn } from '@scylla/ui/utils';
  import type {
    NavItem,
    NavSection,
    RailItem,
    SecondSidebarContent,
  } from '../structs/nav-section.struct.ts';
  import {
    railFor,
    secondSidebarFor,
    selectedRailItem,
    sidebarRootOf,
    withModuleLinks,
  } from './nav-rail.ts';
  import Rail from './Rail.svelte';
  import { createSecondSidebarWidth, RAIL_SLOT_PX } from './second-sidebar-width.state.svelte.ts';
  import SecondSidebar from './SecondSidebar.svelte';
  import SecondSidebarHandle from './SecondSidebarHandle.svelte';
  import type { ShownSidebarHolder } from './shown-sidebar.state.svelte.ts';

  const SECOND_SIDEBAR_ID = 'second-sidebar';
  // The bar: the free room and the separator toggle the rail, the handle on its edge resizes it.
  const RAIL_BAR =
    '[data-slot="sidebar-rail-space"], [data-slot="sidebar-rail-separator"], [data-slot="second-sidebar-handle"]';

  interface Props {
    sections: NavSection[];
    params: Readonly<Record<string, string | undefined>>;
    ready: boolean;
    contributions: readonly ShellContributions[];
    /** Receives what this sidebar shows, for the crumbs of the top bar of the frame. */
    shownSidebar?: ShownSidebarHolder;
  }

  let { sections, params, ready, contributions, shownSidebar }: Props = $props();

  let root = $state<HTMLElement>();
  let railOpen = $state(false);
  let viewportWidth = $state(window.innerWidth);
  const width = createSecondSidebarWidth(() => viewportWidth);
  const sidebarWidth = $derived(RAIL_SLOT_PX + width.current);

  // A menu opened from the rail is in a portal: a press in it is outside the rail.
  const menuIsOpen = () => !!root?.querySelector('[data-state="open"]');

  const pathname = $derived(routePathname());
  const rail = $derived(railFor(sections));
  const selected = $derived(selectedRailItem(rail, pathname));
  const content = $derived<SecondSidebarContent | undefined>(
    selected && secondSidebarFor(selected, sections, params),
  );
  // No section matches the URL (the not-found page): no empty column, the rail stays alone.
  const collapsed = $derived(ready && !content);
  const containerWidth = $derived(collapsed ? RAIL_SLOT_PX : sidebarWidth);

  // Once, in this component: a source can create a query.
  const linkSources = untrack(() =>
    contributions.flatMap(shell => shell.secondSidebarLinks?.(() => content?.id) ?? []),
  );
  const searchSources = untrack(() =>
    contributions.flatMap(shell => shell.secondSidebarSearch?.(() => content?.id) ?? []),
  );
  const search = $derived(searchSources.map(source => source()).find(Boolean));
  const shown = $derived(
    content && withModuleLinks(content, linkSources.flatMap(links => links())),
  );

  const panel = $derived<Component | undefined>(
    content && contributions.map(shell => shell.secondSidebarPanels?.[content.id]).find(Boolean),
  );
  const panelCrumb = $derived(
    content &&
      contributions.map(shell => shell.secondSidebarPanelCrumbs?.[content.id]).find(Boolean),
  );
  // The rows of `shown` (with the links of the modules): this sidebar creates their sources.
  const crumbRoot = $derived(
    sidebarRootOf(shown, pathname, panel ? { crumb: panelCrumb } : undefined),
  );
  // In the script, not in an effect: the first render of the top bar has the value.
  const detachShown = untrack(() => shownSidebar?.show(() => ({ ready, root: crumbRoot })));
  onDestroy(() => detachShown?.());

  const footers = $derived<readonly Component[]>(
    contributions.flatMap(shell => shell.sidebarFooter ?? []),
  );
  const badges = $derived(contributions.flatMap(shell => shell.navBadge ?? []));
  const Brand = $derived(contributions.flatMap(shell => shell.brand ?? []).at(-1));

  const openPage = (page: NavItem) => {
    contributions.forEach(shell => shell.onNavOpen?.(page.url));
    navigateTo(page.href);
  };

  const openItem = (item: RailItem) => {
    railOpen = false;
    const first = item.pages[0];
    if (first) openPage(first);
  };

  const closeOnOutsidePress = (event: PointerEvent) => {
    if (menuIsOpen() || root?.contains(event.target as Node | null)) return;
    railOpen = false;
  };

  const onBar = (target: EventTarget | null) =>
    target instanceof Element && !!target.closest(RAIL_BAR);

  // After the handlers of the click: a choice in a menu of the rail closes the menu first.
  const closeOnClick = (event: MouseEvent) => {
    if (onBar(event.target)) return;
    queueMicrotask(() => {
      if (!menuIsOpen()) railOpen = false;
    });
  };

  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !menuIsOpen()) railOpen = false;
  };
</script>

<svelte:window
  bind:innerWidth={viewportWidth}
  onpointerdown={closeOnOutsidePress}
  onclick={closeOnClick}
  onkeydown={closeOnEscape}
/>

<div
  bind:this={root}
  data-slot="sidebar-container"
  class={cn(
    'relative h-svh shrink-0 transition-[width] duration-200 ease-out motion-reduce:transition-none',
    width.dragging && 'transition-none',
  )}
  style:width="{containerWidth}px"
>
  <Rail
    {rail}
    {selected}
    {ready}
    {footers}
    brand={Brand}
    open={railOpen}
    openWidth={sidebarWidth}
    onToggle={() => (railOpen = !railOpen)}
    onOpenItem={openItem}
    class={cn('absolute top-0 bottom-0 left-0 z-20', width.dragging && 'transition-none')}
  />
  {#if !collapsed}
    <SecondSidebar
      id={SECOND_SIDEBAR_ID}
      content={shown}
      {panel}
      {search}
      {pathname}
      {ready}
      {badges}
      onOpenPage={openPage}
      class="absolute top-0 right-0 bottom-0 left-14"
    />
  {/if}
  {#if ready && content}
    <SecondSidebarHandle
      {width}
      controls={SECOND_SIDEBAR_ID}
      class="absolute top-0 -right-1.5 bottom-0 z-30"
    />
  {/if}
</div>
