<script lang="ts">
  import type { Snippet } from 'svelte';
  import { overscrollGlow } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { SidebarInset, SidebarProvider } from '@scylla/ui/primitives';
  import AppSidebar from '../AppSidebar/AppSidebar.svelte';
  import { createShownSidebar } from '../AppSidebar/shown-sidebar.state.svelte.ts';
  import { shellConfig } from '../shell-config.ts';
  import { shellMessages } from '../shell.messages.ts';
  import SpaceFrame from '../SpaceFrame/SpaceFrame.svelte';
  import TopBar from '../TopBar/TopBar.svelte';

  /** `space`: the id of the space of the page, from its mount. */
  let { children, space }: { children: Snippet; space?: string } = $props();

  const config = shellConfig();
  const overlays = config.contributions.flatMap(shell => shell.overlays ?? []);
  const bottomInset = Math.max(0, ...config.contributions.map(shell => shell.bottomInset ?? 0));
  // What the double sidebar shows, for the crumbs of the top bar.
  const shownSidebar = createShownSidebar();

  // The skip link moves the focus and writes no hash: the share button copies the address.
  const PAGES_ID = 'main-content';
  const skipToContent = (event: MouseEvent) => {
    event.preventDefault();
    document.getElementById(PAGES_ID)?.focus();
  };

  const spaceSection = $derived.by(() => {
    const section = config.sections.find(({ id }) => id === space);
    return section?.space ? { ...section, space: section.space } : undefined;
  });
</script>

{#snippet pages()}
  <!--
    A page that fills the view ends above the band of the overlays, and a control that the
    keyboard scrolls into view stops above it (`scroll-pb-*`). The room of the scroll bar is kept
    when the page is shorter than the view: a page that grows (a section that opens, a list that
    loads) does not get narrower and move all its content to the left.
  -->
  <div
    id={PAGES_ID}
    tabindex="-1"
    style:--shell-bottom-inset="{bottomInset}px"
    class="relative min-h-0 flex-1 wrap-break-word scroll-pb-(--shell-bottom-inset) overflow-y-auto [scrollbar-gutter:stable] px-2 pt-2 pb-[max(0.5rem,var(--shell-bottom-inset))] md:px-8 md:pt-8 md:pb-[max(2rem,var(--shell-bottom-inset))] focus:outline-none"
    {@attach overscrollGlow({ edges: 'both', size: 'page' })}
  >
    {@render children()}
  </div>
{/snippet}

<SidebarProvider class="h-svh w-full">
  <!-- The first stop of the Tab key (RGAA 12.7). Fixed and out of the view until it has the focus:
       it moves nothing. -->
  <a
    href="#{PAGES_ID}"
    data-slot="skip-link"
    class="fixed top-2 left-2 z-50 -translate-y-16 rounded-md border bg-background px-3 py-2 text-sm text-foreground shadow-md focus:translate-y-0"
    onclick={skipToContent}
  >
    {t(shellMessages.skipToContent)}
  </a>
  {#if spaceSection}
    <SpaceFrame {config} section={spaceSection}>
      {@render pages()}
    </SpaceFrame>
  {:else}
    <AppSidebar {config} {shownSidebar} />
    <SidebarInset class="flex min-w-0 flex-1 flex-col bg-background">
      <TopBar {config} {shownSidebar} />
      {@render pages()}
    </SidebarInset>
  {/if}
  {#each overlays as Overlay, index (index)}
    <Overlay />
  {/each}
</SidebarProvider>
