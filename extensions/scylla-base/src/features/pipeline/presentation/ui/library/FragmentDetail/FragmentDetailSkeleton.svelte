<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { libraryMessages } from '@base/features/pipeline/presentation/messages/library.messages.ts';
</script>

<!-- The page of a fragment that loads: the header and its actions, the nodes, then the cards. -->
<div
  class="flex min-h-full w-full flex-col gap-6 pb-20"
  role="status"
  aria-busy="true"
  aria-label={t(libraryMessages.loading)}
>
  <div class="flex flex-col gap-4">
    <div class="flex items-start gap-4">
      <Skeleton class="size-12 rounded-xl" />
      <div class="flex min-w-0 flex-1 flex-col gap-1.5">
        <div class="flex h-10 items-center"><Skeleton class="h-7 w-56" /></div>
        <div class="flex h-5 items-center"><Skeleton class="h-4 w-72" /></div>
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-2 sm:pl-16">
      <Skeleton class="h-8 w-28" />
      <Skeleton class="h-8 w-28" />
      <Skeleton class="h-8 w-28" />
    </div>
  </div>
  <Skeleton class="h-[507px] w-full rounded-xl" />
  <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
    <Skeleton class="h-52 w-full rounded-xl" />
    <div class="flex flex-col gap-4">
      <Skeleton class="h-[148.5px] w-full rounded-xl" />
      <Skeleton class="h-[148.5px] w-full rounded-xl" />
    </div>
  </div>
</div>
