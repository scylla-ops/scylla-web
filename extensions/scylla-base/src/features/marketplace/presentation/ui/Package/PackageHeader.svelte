<script lang="ts">
  import GitForkIcon from '@lucide/svelte/icons/git-fork';
  import LibraryBigIcon from '@lucide/svelte/icons/library-big';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import StarIcon from '@lucide/svelte/icons/star';
  import { GatedButton, PageAction, PageHeader } from '@scylla/ui';
  import { Button, Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { FragmentIcon, VersionBadge } from '@shared/presentation/ui';
  import { latestPackageVersion } from '@base/features/marketplace/domain/entities/market-package.entity.ts';
  import { marketplaceMessages } from '@base/features/marketplace/presentation/messages/marketplace.messages.ts';
  import { compactCount } from '@base/features/marketplace/presentation/presenters/package.presenter.ts';
  import type { PackagePage } from './package-page.state.svelte.ts';

  let { page }: { page: PackagePage } = $props();

  // With no version, the page shows its error state: the header has no package.
  const latest = $derived(page.pkg && latestPackageVersion(page.pkg));
  const pkg = $derived(latest && page.pkg);
  const loading = $derived(!page.pkg && !page.failure);
  const publisherBadge = $derived(
    pkg?.publisher.official
      ? marketplaceMessages.official
      : pkg?.publisher.verified
        ? marketplaceMessages.verifiedPublisher
        : null,
  );
  const stars = $derived(compactCount(pkg?.stars ?? 0));
</script>

{#snippet leading()}
  {#if loading}
    <Skeleton class="size-12 rounded-xl" />
  {:else if pkg}
    <FragmentIcon class="size-12 [&>svg]:size-6" />
  {/if}
{/snippet}

{#snippet badges()}
  {#if latest}<VersionBadge number={latest.number} filled />{/if}
  {#if publisherBadge}
    <span class="rounded-full border px-2 py-0.5 text-xs font-medium">{t(publisherBadge)}</span>
  {/if}
{/snippet}

{#snippet secondary()}
  {#if loading}
    <!-- The hidden button gives the width of its label in each language. -->
    <Skeleton class="h-8 w-28" />
    <Skeleton>
      <Button variant="outline" class="invisible">
        <GitForkIcon class="size-4" />
        {t(marketplaceMessages.fork)}
      </Button>
    </Skeleton>
  {:else if pkg}
    <!-- During the call, the button keeps its look: a press is short, and its answer is the star. -->
    <GatedButton
      variant="outline"
      aria-pressed={pkg.starred}
      aria-busy={page.isStarring || undefined}
      allowed={page.canStar}
      deniedReason={t(
        page.status.kind === 'own'
          ? marketplaceMessages.ownPackageStar
          : marketplaceMessages.libraryLoadError,
      )}
      onclick={() => page.toggleStar()}
    >
      <StarIcon class={cn('size-4', pkg.starred && 'fill-current text-warning')} />
      {t(pkg.starred ? marketplaceMessages.starred(stars) : marketplaceMessages.star(stars))}
    </GatedButton>
    {#if page.showsAdd}
      <GatedButton
        variant="outline"
        allowed={page.canAdd}
        deniedReason={t(marketplaceMessages.libraryLoadError)}
        onclick={() => page.adding.open('forked')}
      >
        <GitForkIcon class="size-4" />
        {t(marketplaceMessages.fork)}
      </GatedButton>
    {/if}
  {/if}
{/snippet}

{#snippet mainAction()}
  {#if pkg && page.showsAdd}
    <PageAction
      icon={PlusIcon}
      label={t(marketplaceMessages.addToLibrary)}
      allowed={page.canAdd}
      deniedReason={t(marketplaceMessages.libraryLoadError)}
      onclick={() => page.adding.open('linked')}
    />
  {:else if pkg && page.canOpenInLibrary}
    <PageAction
      icon={LibraryBigIcon}
      label={t(marketplaceMessages.openInLibrary)}
      onclick={() => page.openInLibrary()}
    />
  {/if}
{/snippet}

<PageHeader
  {loading}
  title={pkg?.name ?? t(marketplaceMessages.package)}
  {leading}
  {badges}
  description={pkg &&
    `${pkg.description} · ${t(marketplaceMessages.byPublisher(pkg.publisher.handle))}`}
  {secondary}
  pinned={mainAction}
/>
