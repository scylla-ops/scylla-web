<script lang="ts">
  import { fade } from 'svelte/transition';
  import type { Component } from 'svelte';
  import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
  import FolderIcon from '@lucide/svelte/icons/folder';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import {
    openFormAt,
    type SecondSidebarSearch,
    type SecondSidebarSectionAction,
  } from '@scylla/core-sdk';
  import {
    ColorGlyph,
    EntityIcon,
    enter,
    exit,
    MORPH_BOX_CLASS,
    morphHeight,
    motionDuration,
    overscrollGlow,
    prefersReducedMotion,
    SearchField,
    StatusShape,
    swapIn,
    swapOut,
  } from '@scylla/ui';
  import { Skeleton } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import type { NavItem, SecondSidebarContent } from '../structs/nav-section.struct.ts';
  import { NAV_DANGER_APART_CLASS, NAV_HEADING_CLASS } from './nav-classes.ts';
  import NavRowAction from './NavRowAction.svelte';
  import { activePageOf, pageRuns, sectionFadeKey, sectionMarks } from './nav-rail.ts';
  import { SECTION_FADE_MS } from '../shell-motion.ts';

  interface Props {
    id?: string;
    content: SecondSidebarContent | undefined;
    /** Replaces the title and the links of `content`. */
    panel?: Component;
    /** A search field above the links. */
    search?: SecondSidebarSearch;
    pathname: string;
    /** False when the selected link is out of this list, e.g. in the nav of the sheet of a phone. */
    selects?: boolean;
    ready: boolean;
    badges: readonly Component<{ url: string }>[];
    /** `go`: how to open it, `navigateTo` by default. */
    onOpenPage: (page: NavItem, go?: (href: string) => void) => void;
    /** The links only, with no title above them: the top bar of a space shows it. */
    untitled?: boolean;
    class?: string;
  }

  let {
    id,
    content,
    pathname,
    selects = true,
    ready,
    badges,
    onOpenPage,
    panel: Panel,
    search,
    untitled = false,
    class: className,
  }: Props = $props();

  const active = $derived(content && selects ? activePageOf(content.pages, pathname) : undefined);
  const runs = $derived(content ? pageRuns(content.pages) : []);
  const COUNT_FADE_MS = 150;
  /** The status shapes of the rows, and the smaller ones of the summary of a folded section. */
  const STATUS_PX = 14;
  const SUMMARY_STATUS_PX = 12;
</script>

<!-- `selectable: false`: a row that is never the selected one, e.g. the row back to the list. It has
     no `data-nav-url` and no badge: a tour and a badge find the row of the page itself. -->
{#snippet row(page: NavItem, selectable = true)}
  {#if selectable && page.action}
    {@const { label, href } = page.action}
    <div class="group/nav-row relative">
      {@render rowButton(page, selectable, 'pr-8')}
      <NavRowAction
        {label}
        class="absolute top-1 right-1 pointer-fine:opacity-0 pointer-fine:group-hover/nav-row:opacity-100"
        data-part="nav-row-action"
        onclick={() => onOpenPage({ ...page, href }, openFormAt)}
      />
    </div>
  {:else}
    {@render rowButton(page, selectable)}
  {/if}
{/snippet}

{#snippet rowButton(page: NavItem, selectable: boolean, room?: string)}
  {@const current = selectable && page.href === active?.href}
  <button
    type="button"
    class={cn(
      'flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-sm transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring motion-reduce:transition-none',
      current ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'hover:bg-accent',
      page.danger && 'text-destructive',
      room,
    )}
    aria-current={current ? 'page' : undefined}
    data-nav-url={selectable ? page.url : undefined}
    onclick={() => onOpenPage(page)}
  >
    {#if page.entityIcon}
      <EntityIcon {...page.entityIcon} size={20} />
    {:else if page.icon}
      <page.icon class="size-4 shrink-0" />
    {/if}
    <!-- `flex-auto`: a badge that can shrink gives its room to the name before the name is cut. -->
    <span class="min-w-0 flex-auto truncate" data-hint={page.title}>{page.title}</span>
    {#if page.status}
      <!-- One live mark at most, e.g. a job that runs: the shape of the status, as on the jobs.
           A new tone moves the same shape to its new form. -->
      <span
        data-part="second-sidebar-status"
        class="flex shrink-0"
        data-hint={page.status.label}
        in:swapIn
        out:swapOut
      >
        <StatusShape state={page.status.tone} label={page.status.label} size={STATUS_PX} />
      </span>
    {/if}
    {#if selectable}
      {#each badges as Badge, index (index)}
        <Badge url={page.url} />
      {/each}
    {/if}
  </button>
{/snippet}

{#snippet emptyRow(page: NavItem)}
  <!-- An empty section: one muted call to action, e.g. a new project in an empty group. -->
  <button
    type="button"
    class="flex h-8 w-full cursor-pointer items-center gap-2 rounded-lg px-2 text-left text-sm text-muted-foreground transition-colors outline-hidden hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring motion-reduce:transition-none"
    data-part="second-sidebar-empty-action"
    onclick={() => onOpenPage(page)}
  >
    <PlusIcon class="size-4 shrink-0" aria-hidden="true" />
    <span class="min-w-0 flex-1 truncate">{page.title}</span>
  </button>
{/snippet}

{#snippet sectionAction(action: SecondSidebarSectionAction)}
  <!-- At rest, a mouse sees no "+": it shows on hover and on focus. A touch screen always shows it. -->
  <NavRowAction
    label={action.label}
    class="mr-1 pointer-fine:opacity-0 pointer-fine:group-hover/section:opacity-100"
    data-part="second-sidebar-section-action"
    onclick={() => openFormAt(action.href)}
  />
{/snippet}

<!-- The links of a section are a navigation landmark, named by the section; a panel is not. One
     element for the two: a new element would play no fade on a change of section. -->
<div
  {id}
  role={Panel ? 'complementary' : 'navigation'}
  aria-label={Panel ? undefined : content?.title}
  data-slot="sidebar"
  class={cn('flex flex-col border-r border-sidebar-border bg-second-sidebar pb-2', className)}
>
  <!--
    One key around all the states: a local transition plays only when its own block changes. The
    key of the loading state is not the key of a section (`sectionFadeKey`), thus the content fades
    in after the skeleton and on a change of section, also between a panel and a list of links.
  -->
  {#key sectionFadeKey(content, ready, untitled)}
    <div
      class="flex min-h-0 flex-1 flex-col"
      in:fade={{ duration: ready && !prefersReducedMotion() ? SECTION_FADE_MS : 0 }}
    >
      {#if !ready}
        {#if !untitled}
          <div class="flex h-17 shrink-0 items-center px-4">
            <Skeleton class="h-4 w-24" />
          </div>
        {/if}
        <div class="flex flex-col gap-0.5 px-2 pt-2">
          {#each [0, 1, 2] as index (index)}
            <div class="flex h-8 items-center gap-2 px-2">
              <Skeleton class="size-4 shrink-0 rounded" />
              <Skeleton class="h-4 flex-1" />
            </div>
          {/each}
        </div>
      {:else if Panel && content}
        <Panel />
      {:else if content}
        {#if !untitled}
          <!-- On the line of the top bar (68 px): the first link is at the height of the first
               rail row. -->
          <div class="flex h-17 shrink-0 items-center px-4">
            <h2 class="truncate text-base" data-hint={content.title}>{content.title}</h2>
          </div>
        {/if}
        {#if search}
          <div class="shrink-0 px-2 pt-2 pb-2">
            <SearchField
              size="sm"
              value={search.value}
              onInput={search.onchange}
              label={search.label}
              placeholder={search.placeholder}
            />
          </div>
        {/if}
        <ul
          class={cn(
            'relative flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2 pb-1',
            search ? '-mt-1 pt-1' : 'pt-2',
          )}
          {@attach overscrollGlow({ edges: 'bottom', size: 'sidebar' })}
        >
          {#if content.back}
            <!-- The row back to the list of the rail item, e.g. "All projects": 6 px apart from
                 the pages. It comes with the fade of the content, with no motion of its own. -->
            <li class="mb-1.5" data-part="second-sidebar-back">
              {@render row(content.back, false)}
            </li>
          {/if}
          {#if search?.empty}
            <li class="px-2 py-3 text-center text-sm text-muted-foreground">{search.empty}</li>
          {/if}
          {#each runs as run (run.key)}
            {#if run.section}
              {@const section = run.section}
              <li
                class={cn(run.pages[0]?.apart && NAV_DANGER_APART_CLASS)}
                data-part="second-sidebar-section"
              >
                <!-- The title of a section of links, e.g. a group of projects: it folds them. -->
                <div
                  class="group/section flex h-8 items-center rounded-lg transition-colors hover:bg-accent motion-reduce:transition-none"
                >
                  <button
                    type="button"
                    class="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left text-xs font-semibold text-muted-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring"
                    aria-expanded={!section.folded}
                    onclick={() => section.onToggle(!section.folded)}
                  >
                    <ChevronRightIcon
                      class={cn(
                        'size-3.5 shrink-0 transition-transform duration-200 motion-reduce:transition-none',
                        !section.folded && 'rotate-90',
                      )}
                      aria-hidden="true"
                    />
                    {#if section.icon}
                      <section.icon class="size-4 shrink-0" aria-hidden="true" />
                    {:else}
                      <ColorGlyph icon={FolderIcon} color={section.color} />
                    {/if}
                    <span class="min-w-0 flex-1 truncate" data-hint={section.title}>{section.title}</span>
                    {#if section.folded}
                      <!-- The hidden rows keep their news: a mark for each tone, a failure first. -->
                      {#each sectionMarks(run.pages) as mark (mark.tone)}
                        <span
                          data-part="second-sidebar-section-status"
                          class="flex shrink-0"
                          data-hint={mark.label}
                          in:swapIn
                          out:swapOut
                        >
                          <StatusShape state={mark.tone} label={mark.label} size={SUMMARY_STATUS_PX} />
                        </span>
                      {/each}
                      <span
                        class="shrink-0 tabular-nums"
                        transition:fade={{ duration: motionDuration(COUNT_FADE_MS) }}
                      >
                        {run.pages.filter(page => !page.placeholder).length}
                      </span>
                    {/if}
                  </button>
                  {#if section.action}
                    {@render sectionAction(section.action)}
                  {/if}
                </div>
                <!-- The links fold in one box, as the cards of a section of the projects page. -->
                <div class={MORPH_BOX_CLASS} {@attach morphHeight}>
                  {#if !section.folded}
                    <!-- Indented under the title: the links belong to the section. -->
                    <ul class="flex flex-col gap-0.5 pt-0.5 pl-3" in:enter out:exit>
                      {#each run.pages as page (page.href)}
                        {#if !page.placeholder}
                          <li>{@render row(page)}</li>
                        {:else if page.href}
                          <li>{@render emptyRow(page)}</li>
                        {/if}
                      {/each}
                    </ul>
                  {/if}
                </div>
              </li>
            {:else}
              {#each run.pages as page (page.href)}
                <li class={cn((page.danger || page.apart) && NAV_DANGER_APART_CLASS)}>
                  {#if page.heading}
                    <p class={NAV_HEADING_CLASS}>{page.heading}</p>
                  {/if}
                  {@render row(page)}
                </li>
              {/each}
            {/if}
          {/each}
        </ul>
      {/if}
    </div>
  {/key}
</div>
