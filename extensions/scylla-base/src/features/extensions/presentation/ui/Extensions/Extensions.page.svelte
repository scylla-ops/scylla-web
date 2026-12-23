<script lang="ts">
  import PuzzleIcon from '@lucide/svelte/icons/puzzle';
  import { createQuery, isRetrying } from '@scylla/core-sdk';
  import { EmptyState, ErrorState, FeatureHeader } from '@scylla/ui';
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

{#if isLoadFailed(extensionsQuery)}
  <ErrorState
    message={t(extensionsMessages.loadError)}
    onRetry={() => void extensionsQuery.refetch()}
    {retrying}
  />
{:else}
  <div class="flex h-full w-full flex-col overflow-hidden">
    <div class="px-2 pt-2">
      <p class="mb-1 font-mono text-xs uppercase tracking-wider text-muted-foreground">
        {t(extensionsMessages.platform)}
      </p>
      <FeatureHeader
        count={extensionsQuery.data?.length}
        label={t(extensionsMessages.extension)}
        pluralLabel={t(extensionsMessages.extensions)}
      />
    </div>

    {#if extensionsQuery.isLoading}
      <div
        class="grid gap-3 p-2 sm:grid-cols-2 lg:grid-cols-3"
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
        class="m-2"
        icon={PuzzleIcon}
        title={t(extensionsMessages.noExtensions)}
        description={t(extensionsMessages.noExtensionsHint)}
      />
    {:else}
      <div class="relative grid gap-3 overflow-y-auto p-2 sm:grid-cols-2 lg:grid-cols-3">
        {#each extensions as extension (extension.id)}
          <ExtensionCard {extension} />
        {/each}
      </div>
    {/if}
  </div>
{/if}
