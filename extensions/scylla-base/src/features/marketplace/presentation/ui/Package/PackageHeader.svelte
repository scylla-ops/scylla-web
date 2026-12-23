<script lang="ts">
  import GitForkIcon from '@lucide/svelte/icons/git-fork';
  import LibraryBigIcon from '@lucide/svelte/icons/library-big';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import StarIcon from '@lucide/svelte/icons/star';
  import { GatedButton } from '@scylla/ui';
  import { Button } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { FragmentIcon, VersionBadge } from '@shared/presentation/ui';
  import { latestPackageVersion } from '@base/features/marketplace/domain/entities/market-package.entity.ts';
  import { marketplaceMessages } from '@base/features/marketplace/presentation/messages/marketplace.messages.ts';
  import { compactCount } from '@base/features/marketplace/presentation/presenters/package.presenter.ts';
  import type { PackagePage } from './package-page.state.svelte.ts';

  let { page }: { page: PackagePage } = $props();

  const pkg = $derived(page.pkg!);
  const publisherBadge = $derived(
    pkg.publisher.official
      ? marketplaceMessages.official
      : pkg.publisher.verified
        ? marketplaceMessages.verifiedPublisher
        : null,
  );
  const stars = $derived(compactCount(pkg.stars));
</script>

<header class="flex flex-wrap items-start gap-4">
  <FragmentIcon class="size-12 [&>svg]:size-6" />
  <!-- The name stays whole: in a narrow header, the buttons go below the text, then the badges. -->
  <div class="flex min-w-56 flex-1 flex-col gap-1">
    <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
      <h1 class="truncate">{pkg.name}</h1>
      <VersionBadge number={latestPackageVersion(pkg).number} filled />
      {#if publisherBadge}
        <span class="rounded-full border px-2 py-0.5 text-xs font-medium">{t(publisherBadge)}</span>
      {/if}
    </div>
    <p class="text-sm text-muted-foreground">
      {pkg.description} · {t(marketplaceMessages.byPublisher(pkg.publisher.handle))}
    </p>
  </div>
  <div class="flex max-w-full shrink-0 flex-wrap items-center gap-2">
    <Button
      variant="outline"
      aria-pressed={pkg.starred}
      disabled={!page.canStar}
      onclick={() => page.toggleStar()}
    >
      <StarIcon class={cn('size-4', pkg.starred && 'fill-current text-warning')} />
      {t(pkg.starred ? marketplaceMessages.starred(stars) : marketplaceMessages.star(stars))}
    </Button>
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
      <GatedButton
        allowed={page.canAdd}
        deniedReason={t(marketplaceMessages.libraryLoadError)}
        onclick={() => page.adding.open('linked')}
      >
        <PlusIcon class="size-4" />
        {t(marketplaceMessages.addToLibrary)}
      </GatedButton>
    {:else if page.canOpenInLibrary}
      <Button onclick={() => page.openInLibrary()}>
        <LibraryBigIcon class="size-4" />
        {t(marketplaceMessages.openInLibrary)}
      </Button>
    {/if}
  </div>
</header>
