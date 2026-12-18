<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { libraryMessages } from '@base/features/pipeline/presentation/messages/library.messages.ts';
</script>

<!--
  The page of a fragment that loads: the header and its actions, the nodes, then the cards. The
  rows wrap as the real rows do, so each block has the height of the real block at each width.
-->
<div
  class="flex min-h-full w-full flex-col gap-6 pb-20"
  role="status"
  aria-busy="true"
  aria-label={t(libraryMessages.loading)}
>
  <div data-part="fragment-skeleton-header" class="flex shrink-0 flex-col gap-4">
    <div class="flex items-start gap-4">
      <Skeleton class="size-12 shrink-0 rounded-xl" />
      <div class="flex min-w-0 flex-1 flex-col gap-1.5">
        <!-- The name, the version and the kind: the badges wrap below a long name. -->
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <div class="flex h-[30px] items-center sm:h-10"><Skeleton class="h-7 w-60 max-w-full" /></div>
          <Skeleton class="h-[22px] w-8 rounded-full" />
          <Skeleton class="h-[22px] w-20 rounded-full" />
        </div>
        <div class="flex h-5 items-center"><Skeleton class="h-4 w-72 max-w-full" /></div>
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-2 sm:pl-16">
      <Skeleton class="h-8 w-36" />
      <Skeleton class="h-8 w-24" />
      <Skeleton class="h-8 w-48" />
    </div>
  </div>
  <!-- The card of the nodes: its bar wraps below 640 px, as the real one. -->
  <div
    data-part="fragment-skeleton-nodes"
    class="skeleton-frame flex shrink-0 flex-col overflow-hidden rounded-xl border bg-card"
  >
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-3">
      <Skeleton class="h-6 w-16" />
      <Skeleton class="h-3 w-12" />
      <div class="ml-auto flex h-8 items-center"><Skeleton class="h-3 w-80 max-w-full" /></div>
    </div>
    <div class="h-[28rem] p-4"><Skeleton class="size-full rounded-lg" /></div>
  </div>
  <div class="grid shrink-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
    <Skeleton class="h-52 w-full rounded-xl" />
    <div class="flex flex-col gap-4">
      <Skeleton class="h-48 w-full rounded-xl" />
      <Skeleton class="h-[86px] w-full rounded-xl" />
    </div>
  </div>
</div>
