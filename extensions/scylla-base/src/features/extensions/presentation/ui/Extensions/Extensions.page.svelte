<script lang="ts">
  import PuzzleIcon from '@lucide/svelte/icons/puzzle';
  import { createQuery, isRetrying } from '@scylla/core-sdk';
  import { EmptyState, ErrorState, FeatureHeader, PageFrame } from '@scylla/ui';
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { extensionQueries } from '@base/features/extensions/presentation/extensions.queries.ts';
  import ExtensionCard from './ExtensionCard.svelte';
  import { extensionsMessages } from '@base/features/extensions/presentation/messages/extensions.messages.ts';

  const extensionsQuery = createQuery(() => extensionQueries.installed());
  const extensions = $derived(extensionsQuery.data ?? []);
  const retrying = $derived(isRetrying(extensionsQuery));
</script>

<PageFrame>
  <FeatureHeader
    count={extensionsQuery.data?.length}
    label={t(extensionsMessages.extension)}
    pluralLabel={t(extensionsMessages.extensions)}
  />

  {#if isLoadFailed(extensionsQuery)}
    <ErrorState
      message={t(extensionsMessages.loadError)}
      onRetry={() => void extensionsQuery.refetch()}
      {retrying}
    />
  {:else if extensionsQuery.isLoading}
    <div
      class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
      role="status"
      aria-busy="true"
      aria-label={t(extensionsMessages.loading)}
    >
      {#each { length: 3 } as _, index (index)}
        <Skeleton class="h-35 w-full rounded-xl" />
      {/each}
    </div>
  {:else if extensions.length === 0}
    <EmptyState
      icon={PuzzleIcon}
      title={t(extensionsMessages.noExtensions)}
      description={t(extensionsMessages.noExtensionsHint)}
    />
  {:else}
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {#each extensions as extension (extension.id)}
        <ExtensionCard {extension} />
      {/each}
    </div>
  {/if}
</PageFrame>
