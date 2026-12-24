<script lang="ts">
  import LibraryBigIcon from '@lucide/svelte/icons/library-big';
  import PackagePlusIcon from '@lucide/svelte/icons/package-plus';
  import SearchXIcon from '@lucide/svelte/icons/search-x';
  import StoreIcon from '@lucide/svelte/icons/store';
  import UploadIcon from '@lucide/svelte/icons/upload';
  import XIcon from '@lucide/svelte/icons/x';
  import { can, Permission } from '@platform/authz';
  import { scyllaNavigate } from '@platform/context';
  import { EmptyState, enter, ErrorState, PageFrame, PageHeader } from '@scylla/ui';
  import { Button, Tabs, TabsList, TabsTrigger } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { marketplaceMessages } from '@base/features/marketplace/presentation/messages/marketplace.messages.ts';
  import MarketplaceFilters from './MarketplaceFilters.svelte';
  import MarketplaceSkeleton from './MarketplaceSkeleton.svelte';
  import MarketplaceToolbar from './MarketplaceToolbar.svelte';
  import PackageCard from './PackageCard.svelte';
  import {
    createMarketplace,
    MARKETPLACE_SEARCH_ID,
    type MarketplaceTab,
  } from './marketplace.state.svelte.ts';

  const marketplace = createMarketplace();

  /** The library is where a fragment goes public: the empty tabs lead there when the person can. */
  const canOpenLibrary = $derived(can(Permission.LIST_PIPELINES_BY_WORKSPACE));
  const openLibrary = () => scyllaNavigate.goToWorkspaceRoute('library');

  const clearFilters = () => {
    marketplace.clear();
    document.getElementById(MARKETPLACE_SEARCH_ID)?.focus();
  };
</script>

<!-- A fragment goes public from its page in the library, where its checks run. -->
{#snippet publish()}
  <Button variant="outline" onclick={openLibrary}>
    <UploadIcon class="size-4" />
    {t(marketplaceMessages.publishFragment)}
  </Button>
{/snippet}

<PageFrame>
  <PageHeader
    title={t(marketplaceMessages.title)}
    description={t(marketplaceMessages.subtitle)}
    secondary={publish}
  />
  {#if marketplace.isError && !marketplace.isLoading}
    <ErrorState
      message={t(marketplaceMessages.loadError)}
      onRetry={marketplace.retry}
      retrying={marketplace.isRetrying}
    />
  {:else}
    <MarketplaceToolbar {marketplace} />
    {#if marketplace.isLoading}
      <MarketplaceSkeleton />
    {:else}
      <div class="flex flex-col gap-6" in:enter>
        <Tabs value={marketplace.tab} onValueChange={value => (marketplace.tab = value as MarketplaceTab)}>
          <TabsList>
            <TabsTrigger value="explore">{t(marketplaceMessages.explore)}</TabsTrigger>
            <TabsTrigger value="added">
              {t(
                marketplace.counts
                  ? marketplaceMessages.addedTo(marketplace.workspaceName, marketplace.counts.added)
                  : marketplaceMessages.addedToUnknown(marketplace.workspaceName),
              )}
            </TabsTrigger>
            <TabsTrigger value="published">
              {t(
                marketplace.counts
                  ? marketplaceMessages.publishedBy(marketplace.workspaceName, marketplace.counts.published)
                  : marketplaceMessages.publishedByUnknown(marketplace.workspaceName),
              )}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
          <MarketplaceFilters {marketplace} />
          {#if marketplace.tabFailure}
            <div class="rounded-xl border"><ErrorState size="compact" {...marketplace.tabFailure} /></div>
          {:else}
            <section class="flex min-w-0 flex-col gap-3" aria-labelledby="marketplace-results">
              <div class="flex items-baseline gap-2 text-sm">
                <h2 id="marketplace-results" class="text-sm">
                  {t(marketplaceMessages.fragmentCount(marketplace.shown.length))}
                </h2>
                {#if marketplace.filter.verifiedOnly}
                  <span class="text-xs text-muted-foreground">{t(marketplaceMessages.verifiedPublishers)}</span>
                {/if}
                {#if marketplace.isFiltered}
                  <button
                    type="button"
                    class="ml-auto text-xs font-medium text-primary hover:underline"
                    onclick={() => marketplace.clear()}
                  >
                    {t(marketplaceMessages.clearFilters)}
                  </button>
                {/if}
              </div>
              {#if marketplace.shown.length}
                <!-- Breakpoints are viewport-wide and the sidebars take ~29rem: late 2nd and 3rd columns. -->
                <ul class="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
                  {#each marketplace.shown as pkg (pkg.id)}
                    <li><PackageCard {pkg} status={marketplace.statusOf(pkg.id)} /></li>
                  {/each}
                </ul>
              {:else if marketplace.tabHasPackages}
                <EmptyState
                  size="compact"
                  icon={SearchXIcon}
                  title={t(marketplaceMessages.noMatch)}
                  description={t(marketplaceMessages.noMatchHint)}
                  action={{
                    label: t(marketplaceMessages.clearFilters),
                    icon: XIcon,
                    onSelect: clearFilters,
                  }}
                />
              {:else if marketplace.tab === 'added'}
                <EmptyState
                  icon={PackagePlusIcon}
                  title={t(marketplaceMessages.noneAdded(marketplace.workspaceName))}
                  description={t(marketplaceMessages.noneAddedHint)}
                  action={{
                    label: t(marketplaceMessages.exploreMarketplace),
                    icon: StoreIcon,
                    onSelect: () => (marketplace.tab = 'explore'),
                  }}
                />
              {:else if marketplace.tab === 'published'}
                <EmptyState
                  icon={UploadIcon}
                  title={t(marketplaceMessages.nonePublished(marketplace.workspaceName))}
                  description={t(marketplaceMessages.nonePublishedHint)}
                  action={canOpenLibrary
                    ? {
                        label: t(marketplaceMessages.openLibrary),
                        icon: LibraryBigIcon,
                        onSelect: openLibrary,
                      }
                    : undefined}
                />
              {:else}
                <EmptyState
                  icon={StoreIcon}
                  title={t(marketplaceMessages.noneYet)}
                  description={t(marketplaceMessages.noneYetHint)}
                  action={canOpenLibrary
                    ? {
                        label: t(marketplaceMessages.publishFragment),
                        icon: UploadIcon,
                        onSelect: openLibrary,
                      }
                    : undefined}
                />
              {/if}
            </section>
          {/if}
        </div>
      </div>
    {/if}
  {/if}
</PageFrame>
