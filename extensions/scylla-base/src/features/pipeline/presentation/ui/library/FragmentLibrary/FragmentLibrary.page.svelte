<script lang="ts">
  import LibraryBigIcon from '@lucide/svelte/icons/library-big';
  import SearchXIcon from '@lucide/svelte/icons/search-x';
  import StarIcon from '@lucide/svelte/icons/star';
  import StoreIcon from '@lucide/svelte/icons/store';
  import WorkflowIcon from '@lucide/svelte/icons/workflow';
  import XIcon from '@lucide/svelte/icons/x';
  import { scyllaNavigate } from '@platform/context';
  import { EmptyState, ErrorState, enter } from '@scylla/ui';
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { communityMessages } from '@base/features/pipeline/presentation/messages/community.messages.ts';
  import { libraryMessages } from '@base/features/pipeline/presentation/messages/library.messages.ts';
  import { createFragmentLibrary, LIBRARY_SEARCH_ID } from './fragment-library.state.svelte.ts';
  import FragmentCard from './FragmentCard.svelte';
  import LibraryFilters from './LibraryFilters.svelte';
  import LibraryToolbar from './LibraryToolbar.svelte';

  const library = createFragmentLibrary();

  const clearSearch = () => {
    library.clear();
    document.getElementById(LIBRARY_SEARCH_ID)?.focus();
  };
</script>

{#if library.isError && !library.isLoading}
  <ErrorState
    message={t(libraryMessages.loadError)}
    onRetry={library.retry}
    retrying={library.isRetrying}
  />
{:else}
  <div data-tour="library" class="flex min-h-full w-full flex-col gap-6 pb-20">
    <!-- The toolbar shows while the fragments load: only its title waits for them. -->
    <LibraryToolbar {library} />
    {#if library.isLoading}
      <div class="flex flex-col gap-6" role="status" aria-busy="true" aria-label={t(libraryMessages.loading)}>
        <Skeleton class="h-8 w-80 max-w-full rounded-lg" />
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {#each Array.from({ length: 6 }) as _, index (index)}
            <Skeleton class="h-[182px] w-full rounded-xl" />
          {/each}
        </div>
      </div>
    {:else}
      <div class="flex flex-col gap-6" in:enter>
        <LibraryFilters {library} />
        {#if library.isEmpty && library.tab === 'community'}
          <EmptyState
            icon={StoreIcon}
            title={t(communityMessages.noCommunity)}
            description={t(communityMessages.noCommunityHint)}
            action={{
              label: t(communityMessages.browseMarketplace),
              icon: StoreIcon,
              onSelect: () => scyllaNavigate.goToWorkspaceRoute('marketplace'),
            }}
          />
        {:else if library.isEmpty && library.tab === 'favorites'}
          <EmptyState
            size="compact"
            icon={StarIcon}
            title={t(libraryMessages.noFavorite)}
            description={t(libraryMessages.noFavoriteHint)}
          />
        {:else if library.isEmpty}
          <EmptyState
            icon={LibraryBigIcon}
            title={t(libraryMessages.emptyLibrary)}
            description={t(libraryMessages.emptyLibraryHint)}
            action={{
              label: t(libraryMessages.openPipeline),
              icon: WorkflowIcon,
              onSelect: () => scyllaNavigate.goToWorkspaceRoute('projects'),
            }}
          />
        {:else if !library.shown.length}
          <EmptyState
            size="compact"
            icon={SearchXIcon}
            title={t(libraryMessages.noMatch)}
            description={t(libraryMessages.noMatchHint)}
            action={{ label: t(libraryMessages.clearSearch), icon: XIcon, onSelect: clearSearch }}
          />
        {:else}
          <!-- Breakpoints are viewport-wide and the sidebar takes ~16rem: late 2nd and 3rd columns. -->
          <div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {#each library.shown as fragment (fragment.id)}
              <FragmentCard {fragment} />
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  </div>
{/if}
