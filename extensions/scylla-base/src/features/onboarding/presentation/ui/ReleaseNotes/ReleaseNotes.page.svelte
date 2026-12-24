<script lang="ts">
  import ArrowUpIcon from '@lucide/svelte/icons/arrow-up';
  import ListIcon from '@lucide/svelte/icons/list';
  import SearchIcon from '@lucide/svelte/icons/search';
  import XIcon from '@lucide/svelte/icons/x';
  import { currentSearch, navigateTo, workspaceUrl } from '@platform/context';
  import {
    EmptyState,
    enter,
    fold,
    followSections,
    PageFrame,
    PageHeader,
    prefersReducedMotion,
    SearchField,
    SegmentedControl,
    unfold,
  } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { Button } from '@scylla/ui/primitives';
  import { releaseNotesMessages as m } from '@base/features/onboarding/presentation/messages/release-notes.messages.ts';
  import {
    KIND_FILTERS,
    KIND_LABELS,
    kindFilterOf,
    versionAnchor,
  } from '@base/features/onboarding/presentation/presenters/release-notes.presenter.ts';
  import PhoneFilters from './PhoneFilters.svelte';
  import { createReleaseNotesPage } from './release-notes-page.state.svelte.ts';
  import { revealVersion, scrollToVersion } from './reveal-version.attachments.svelte.ts';
  import { followVersionLink } from './version-link.effect.svelte.ts';
  import VersionIndex from './VersionIndex.svelte';
  import VersionSection from './VersionSection.svelte';

  let { workspaceSlug, version }: { workspaceSlug?: string; version?: string } = $props();

  const page = createReleaseNotesPage(version);
  // The links from outside the page: the command bar, the What's new dialog, Back and Forward.
  const address = followVersionLink(
    workspaceUrl(workspaceSlug ?? '', 'help/changelog'),
    version,
    page.arrive,
  );
  const versions = $derived(page.view.versions);
  const latest = $derived(versions[0]?.note.version);
  const oldest = $derived(versions[versions.length - 1]?.note.version ?? '');

  const href = (item: string) => workspaceUrl(workspaceSlug ?? '', `help/changelog/${item}`);

  const kindOptions = $derived(
    KIND_FILTERS.map(kind => ({
      value: kind,
      label: t(KIND_LABELS[kind]),
      count: page.view.counts[kind],
    })),
  );

  let top = $state<HTMLElement | null>(null);

  /**
   * The index and the list of a phone: the page scrolls to the version, and the address and the
   * breadcrumb name it, so a copy of the URL opens it again. The page stays mounted.
   */
  const jump = (item: string) => {
    address.jumped(item);
    page.hold(versionAnchor(item));
    scrollToVersion(item);
    navigateTo(`${href(item)}${currentSearch()}`, { replace: true });
  };

  /** A search with no result in this kind, but with results in the others. */
  const otherKinds = $derived(page.kind !== 'all' && page.view.allResults > 0);

  const SEARCH_ID = 'release-notes-search';
  /** The clear actions under the list give the focus back to the search field. */
  const clearSearch = () => {
    page.clearSearch();
    document.getElementById(SEARCH_ID)?.focus();
  };

  const backToTop = () =>
    top?.scrollIntoView({ behavior: prefersReducedMotion() ? 'instant' : 'smooth', block: 'start' });
</script>

<PageFrame
  width="column"
  class="scroll-mt-8 max-md:scroll-mt-2"
  {@attach revealVersion(() => address.link, page.hold)}
>
  <PageHeader
    bind:ref={top}
    class="scroll-mt-8 max-md:scroll-mt-2"
    title={t(m.releaseNotes)}
    description={t(m.subtitle)}
  />

  <div class="@container/page flex flex-col gap-6">
    <!-- The search and the filter keep their place: only the list under them changes. -->
    <div class="flex flex-col gap-3 @3xl/page:flex-row @3xl/page:items-center">
      <SearchField
        id={SEARCH_ID}
        class="md:w-full @3xl/page:w-72"
        value={page.text}
        placeholder={t(m.searchPlaceholder)}
        label={t(m.search)}
        shortcut
        onInput={page.search}
        onClear={page.clearSearch}
      />
      <div class="hidden @3xl/page:block">
        <SegmentedControl
          size="sm"
          value={page.kind}
          options={kindOptions}
          onChange={value => page.filter(kindFilterOf(value))}
          aria-label={t(m.kindFilter)}
        />
      </div>
      <div class="@3xl/page:hidden">
        <PhoneFilters
          view={page.view}
          kind={page.kind}
          active={page.active}
          searching={page.searching}
          onJump={jump}
          onFilter={page.filter}
        />
      </div>
    </div>

    <div class="grid gap-10 @3xl/page:grid-cols-[13rem_minmax(0,1fr)]">
      <div class="hidden @3xl/page:block">
        <VersionIndex
          {versions}
          active={page.active}
          searching={page.searching}
          {href}
          onJump={jump}
        />
      </div>

      <article
        class="@container/article flex min-w-0 flex-col"
        {@attach followSections(page.follow)}
      >
        <!-- Always in the page, so that a reader of the screen hears each new count, and the
             empty state. -->
        <div aria-live="polite">
          {#if page.summary && page.summary.total > 0}
            <p class="pb-6 text-sm text-muted-foreground" in:enter>
              {t(
                m.results(
                  page.summary.total,
                  page.text.trim(),
                  page.summary.versions,
                  page.summary.highlights,
                  page.summary.changes,
                ),
              )}
            </p>
          {:else if page.shown.length === 0 && otherKinds}
            <EmptyState
              icon={ListIcon}
              title={t(m.noResultInKind(t(KIND_LABELS[page.kind]), page.text.trim()))}
              description={t(m.allKindsResults(page.view.allResults))}
              action={{ label: t(m.showAllKinds), onSelect: () => page.filter('all'), icon: ListIcon }}
            />
          {:else if page.shown.length === 0}
            <EmptyState
              icon={SearchIcon}
              title={t(m.noResult(page.text.trim()))}
              description={t(m.noResultHint)}
              action={{ label: t(m.clearSearch), onSelect: clearSearch, icon: XIcon }}
            />
          {/if}
        </div>

        {#if page.shown.length > 0}
          <div class="flex flex-col gap-10">
            {#each page.shown as item (item.note.version)}
              <div class="not-first:border-t not-first:pt-10" in:unfold out:fold>
                <VersionSection
                  version={item}
                  latest={item.note.version === latest}
                  href={href(item.note.version)}
                  words={page.view.words}
                  filtered={page.searching || page.kind !== 'all'}
                />
              </div>
            {/each}
          </div>

          <div class="flex flex-wrap items-center justify-center gap-3 pt-10 text-center">
            {#if page.searching}
              <p class="text-sm text-muted-foreground">{t(m.noMoreResult(page.text.trim()))}</p>
              <Button variant="ghost" size="sm" onclick={clearSearch}>
                <XIcon aria-hidden="true" />
                {t(m.clearSearch)}
              </Button>
            {:else}
              <p class="text-sm text-muted-foreground">{t(m.readAll(oldest))}</p>
              <Button variant="ghost" size="sm" onclick={backToTop}>
                <ArrowUpIcon aria-hidden="true" />
                {t(m.backToTop)}
              </Button>
            {/if}
          </div>
        {/if}
      </article>
    </div>
  </div>
</PageFrame>
