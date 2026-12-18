<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';
</script>

<!--
  The page of a user that loads: the identity card, then the profile and the sessions. The
  heights follow the width of the page as the real cards (measured values): the name is an `h1`
  (30 px, 40 px from 640 px), the date and the id go on two lines below a card of 624 px, and the
  profile gets a line of text below 336 px.
-->
<div
  class="@container flex w-full flex-col gap-6 pb-20"
  role="status"
  aria-busy="true"
  aria-label={t(userMessages.loading)}
>
  <div
    data-part="user-skeleton-identity"
    class="skeleton-frame flex flex-col items-center gap-4 rounded-xl border px-6 py-6"
  >
    <Skeleton class="size-18 shrink-0 rounded-full" />
    <div class="flex flex-col items-center gap-1">
      <div class="flex h-[30px] items-center sm:h-10"><Skeleton class="h-6 w-56 sm:h-7" /></div>
      <div class="flex h-5 items-center"><Skeleton class="h-4 w-40" /></div>
    </div>
    <Skeleton class="h-[22px] w-20 rounded-full" />
    <div class="h-px w-full bg-border"></div>
    <div
      class="flex h-16 flex-col items-center justify-center gap-1 @min-[624px]:h-8 @min-[624px]:flex-row @min-[624px]:gap-6"
    >
      <div class="flex h-5 items-center"><Skeleton class="h-4 w-36" /></div>
      <div class="flex h-10 items-center gap-2 @min-[624px]:h-8">
        <Skeleton class="h-4 w-14" />
        <Skeleton class="h-4 w-56 max-w-full" />
        <Skeleton class="size-8 shrink-0 rounded-full" />
      </div>
    </div>
  </div>
  <Skeleton
    data-part="user-skeleton-card"
    class="h-[468px] w-full rounded-xl @min-[336px]:h-[452px]"
  />
  <Skeleton data-part="user-skeleton-card" class="h-64 w-full rounded-xl" />
</div>
