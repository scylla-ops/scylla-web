<script lang="ts">
  import { ErrorState, PageFrame, enter } from '@scylla/ui';
  import { Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { loadFragmentNodes, loadFragmentParameters } from '@base/features/pipeline';
  import { latestPackageVersion } from '@base/features/marketplace/domain/entities/market-package.entity.ts';
  import { marketplaceMessages } from '@base/features/marketplace/presentation/messages/marketplace.messages.ts';
  import AddToLibraryDialog from './AddToLibraryDialog.svelte';
  import BeforeYouAdd from './BeforeYouAdd.svelte';
  import LibraryStatusCard from './LibraryStatusCard.svelte';
  import PackageHeader from './PackageHeader.svelte';
  import PackageSkeleton from './PackageSkeleton.svelte';
  import PackageVersions from './PackageVersions.svelte';
  import { createPackagePage } from './package-page.state.svelte.ts';
  import { setPackageCrumbName } from '@base/features/marketplace/presentation/package-crumb.state.svelte.ts';

  interface Props {
    packageId?: string;
  }

  let { packageId }: Props = $props();

  const page = createPackagePage(() => packageId ?? '');
  const pkg = $derived(page.pkg);
  const latest = $derived(pkg && latestPackageVersion(pkg));
  // The name of the package is its crumb in the trail of the top bar.
  $effect(() => {
    setPackageCrumbName(pkg?.name || undefined);
    return () => setPackageCrumbName(undefined);
  });

  /** The versions card of the overview shows the latest ones; its tab shows them all. */
  const SHOWN_VERSIONS = 3;
</script>

<PageFrame>
  <PackageHeader {page} />
  {#if page.failure}
    <ErrorState {...page.failure} />
  {:else if page.isLoading || !pkg}
    <PackageSkeleton />
  {:else if !latest}
    <!-- It loaded with no version: a new read gives the same answer. -->
    <ErrorState message={t(marketplaceMessages.loadError)} />
  {:else}
    <div in:enter>
      <Tabs value={page.tab} onValueChange={tab => page.selectTab(tab)} class="gap-4">
        <TabsList>
          <TabsTrigger value="overview">{t(marketplaceMessages.overview)}</TabsTrigger>
          <TabsTrigger value="versions">{t(marketplaceMessages.versionsTab(pkg.versions.length))}</TabsTrigger>
          <TabsTrigger value="readme">{t(marketplaceMessages.readme)}</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <div class="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div class="flex min-w-0 flex-col gap-4">
              {#await loadFragmentNodes()}
                <Skeleton class="h-[30rem] w-full rounded-xl" />
              {:then { default: FragmentNodes }}
                <FragmentNodes nodes={latest.nodes} />
              {/await}
              {#await loadFragmentParameters() then { default: FragmentParameters }}
                <FragmentParameters parameters={latest.parameters} />
              {/await}
            </div>
            <div class="flex min-w-0 flex-col gap-4">
              <LibraryStatusCard {page} />
              <PackageVersions {pkg} limit={SHOWN_VERSIONS} />
              <BeforeYouAdd {pkg} />
            </div>
          </div>
        </TabsContent>
        <TabsContent value="versions">
          <PackageVersions {pkg} />
        </TabsContent>
        <TabsContent value="readme">
          <article class="max-w-3xl text-sm whitespace-pre-line">{pkg.readme}</article>
        </TabsContent>
      </Tabs>
    </div>
  {/if}
</PageFrame>

{#if pkg && latest}
  <AddToLibraryDialog {page} />
{/if}
