<script lang="ts">
  import GitForkIcon from '@lucide/svelte/icons/git-fork';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import { Button, Skeleton } from '@scylla/ui/primitives';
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
    <!-- On a phone, the title is smaller and the description usually takes two lines. -->
    <div class="flex min-w-56 flex-1 flex-col gap-1">
      <div class="flex h-[30px] items-center sm:h-10"><Skeleton class="h-7 w-56" /></div>
      <div class="flex h-10 flex-col justify-around sm:h-5">
        <Skeleton class="h-4 w-full max-w-72" />
        <Skeleton class="h-4 w-24 sm:hidden" />
      </div>
    </div>
    <!-- The hidden buttons give the width of their label in each language. -->
    <div class="flex max-w-full shrink-0 flex-wrap items-center gap-2">
      <Skeleton class="h-8 w-28" />
      <Skeleton>
        <Button variant="outline" class="invisible">
          <GitForkIcon class="size-4" />
          {t(marketplaceMessages.fork)}
        </Button>
      </Skeleton>
      <Skeleton>
        <Button class="invisible">
          <PlusIcon class="size-4" />
          {t(marketplaceMessages.addToLibrary)}
        </Button>
      </Skeleton>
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
