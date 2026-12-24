<script lang="ts">
  import { routePathname } from '@scylla/core-sdk';
  import {
    getSidebar,
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    Skeleton,
  } from '@scylla/ui/primitives';
  import DoubleSidebar from './DoubleSidebar.svelte';
  import { NAV_SECTION_CARD_CLASS } from './nav-classes.ts';
  import { openNavGroupsOnArrival } from './nav-groups.state.svelte.ts';
  import { reactiveNavSections } from './nav-sections.svelte.ts';
  import NavMain from './NavMain.svelte';
  import {
    activePageOf,
    railFor,
    secondSidebarFor,
    sectionPages,
    selectedRailItem,
    sheetHolderOf,
    sheetSections,
  } from './nav-rail.ts';
  import SheetModuleLinks from './SheetModuleLinks.svelte';
  import type { ShownSidebarHolder } from './shown-sidebar.state.svelte.ts';
  import { mergeParams, type ShellConfig } from '../shell-config.ts';
  import type { NavItem } from '../structs/nav-section.struct.ts';

  interface Props {
    config: ShellConfig;
    /** Receives what the double sidebar shows, for the top bar. The phone does not use it. */
    shownSidebar?: ShownSidebarHolder;
  }

  let { config, shownSidebar }: Props = $props();

  const sidebar = getSidebar();

  const ready = $derived(config.access?.ready() ?? true);
  const footers = $derived(config.contributions.flatMap(shell => shell.sidebarFooter ?? []));

  const titleParams = $derived(
    mergeParams(config.contributions.map(shell => shell.breadcrumbParams)),
  );

  const navSections = reactiveNavSections(() => config);
  const sections = $derived(navSections());

  openNavGroupsOnArrival(() => sections, routePathname);

  // The phone has no second sidebar: its links of the modules go under the section of the URL.
  const sheetContent = $derived.by(() => {
    if (!sidebar.isMobile) return undefined;
    const selected = selectedRailItem(railFor(sections), routePathname());
    return selected && secondSidebarFor(selected, sections, titleParams);
  });
  // One selected link in the sheet: the longest match of the URL, in the nav and in the links of the
  // modules together.
  let activeLink = $state.raw<NavItem>();
  const activePage = $derived.by(() => {
    const pages = sheetSections(sections, routePathname()).flatMap(sectionPages);
    return activePageOf(activeLink ? [...pages, activeLink] : pages, routePathname());
  });
  const holder = $derived(sheetContent && sheetHolderOf(sections, sheetContent.id));
</script>

{#snippet moduleLinks()}
  {#if sheetContent}
    {#key sheetContent.id}
      <SheetModuleLinks
        content={sheetContent}
        contributions={config.contributions}
        onActive={page => (activeLink = page)}
        selects={activePage === activeLink}
      />
    {/key}
  {/if}
{/snippet}

{#if sidebar.isMobile}
  <Sidebar>
    <SidebarContent class="gap-3 p-2">
      {#if ready}
        <NavMain
          {sections}
          active={activePage}
          contributions={config.contributions}
          after={holder ? { sectionId: holder, content: moduleLinks } : undefined}
        />
      {:else}
        <SidebarGroup class={NAV_SECTION_CARD_CLASS}>
          <div class="flex flex-col gap-1">
            {#each [0, 1, 2, 3] as index (index)}
              <div class="flex h-8 items-center gap-2 px-2">
                <Skeleton class="size-4 shrink-0 rounded" />
                <Skeleton class="h-4 flex-1" />
              </div>
            {/each}
          </div>
        </SidebarGroup>
      {/if}
    </SidebarContent>
    <SidebarFooter class="flex flex-col gap-2 p-2">
      {#each footers as Footer, index (index)}
        <Footer />
      {/each}
    </SidebarFooter>
  </Sidebar>
{:else}
  <DoubleSidebar
    {sections}
    params={titleParams}
    {ready}
    contributions={config.contributions}
    {shownSidebar}
  />
{/if}
