<script lang="ts">
  import { CARD_GRID_CLASS } from '@scylla/ui';
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { marketplaceMessages } from '@base/features/marketplace/presentation/messages/marketplace.messages.ts';
</script>

<!-- The marketplace that loads, below its header: the tabs, the filters, then the cards. -->
<div class="flex flex-col gap-6" role="status" aria-busy="true" aria-label={t(marketplaceMessages.loading)}>
  <Skeleton class="h-8 w-96 max-w-full rounded-lg" />
  <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
    <div class="flex flex-col gap-5">
      {#each Array.from({ length: 3 }) as _, index (index)}
        <div class="flex flex-col gap-2">
          <Skeleton class="h-3 w-24" />
          <Skeleton class="h-5 w-full" />
          <Skeleton class="h-5 w-3/4" />
        </div>
      {/each}
    </div>
    <div class="flex min-w-0 flex-col gap-3">
      <div class="flex h-5 items-center"><Skeleton class="h-4 w-28" /></div>
      <div
        data-part="marketplace-skeleton-grid"
        class={CARD_GRID_CLASS}
      >
        {#each Array.from({ length: 6 }) as _, index (index)}
          <Skeleton data-part="marketplace-skeleton-card" class="h-[182px] w-full rounded-xl" />
        {/each}
      </div>
    </div>
  </div>
</div>
