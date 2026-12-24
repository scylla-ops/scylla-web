<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { marketplaceMessages } from '@base/features/marketplace/presentation/messages/marketplace.messages.ts';
</script>

<!-- The page of a package that loads, under its header: the tabs, then the overview and its cards. -->
<div
  role="status"
  aria-busy="true"
  aria-label={t(marketplaceMessages.loading)}
>
  <div class="flex flex-col gap-4">
    <Skeleton class="h-8 w-72 rounded-lg" />
    <div class="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <Skeleton data-part="package-skeleton-overview" class="h-[30rem] w-full rounded-xl" />
      <div class="flex flex-col gap-4">
        <Skeleton data-part="package-skeleton-card" class="h-40 w-full rounded-xl" />
        <Skeleton data-part="package-skeleton-card" class="h-48 w-full rounded-xl" />
        <Skeleton data-part="package-skeleton-card" class="h-40 w-full rounded-xl" />
      </div>
    </div>
  </div>
</div>
