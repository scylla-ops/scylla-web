<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { marketplaceMessages } from '@base/features/marketplace/presentation/messages/marketplace.messages.ts';
</script>

<!-- The page of a package that loads: the header, the tabs, then the overview and its cards. -->
<div
  class="flex min-h-full w-full flex-col gap-6 pb-20"
  role="status"
  aria-busy="true"
  aria-label={t(marketplaceMessages.loading)}
>
  <div class="flex flex-wrap items-start gap-4">
    <Skeleton class="size-12 rounded-xl" />
    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <div class="flex h-10 items-center"><Skeleton class="h-7 w-56" /></div>
      <div class="flex h-5 items-center"><Skeleton class="h-4 w-72" /></div>
    </div>
    <div class="flex shrink-0 items-center gap-2">
      <Skeleton class="h-8 w-28" />
      <Skeleton class="h-8 w-28" />
    </div>
  </div>
  <div class="flex flex-col gap-4">
    <Skeleton class="h-8 w-72 rounded-lg" />
    <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <Skeleton data-part="package-skeleton-overview" class="h-[30rem] w-full rounded-xl" />
      <div class="flex flex-col gap-4">
        <Skeleton data-part="package-skeleton-card" class="h-40 w-full rounded-xl" />
        <Skeleton data-part="package-skeleton-card" class="h-48 w-full rounded-xl" />
        <Skeleton data-part="package-skeleton-card" class="h-40 w-full rounded-xl" />
      </div>
    </div>
  </div>
</div>
