<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';
</script>

<!-- The page of a user that loads: the identity card, then the profile and the sessions. -->
<div
  class="flex w-full flex-col gap-6 pb-20"
  role="status"
  aria-busy="true"
  aria-label={t(userMessages.loading)}
>
  <div class="skeleton-frame flex flex-col items-center gap-4 rounded-xl border py-6">
    <Skeleton class="size-18 rounded-full" />
    <div class="flex flex-col items-center gap-1">
      <div class="flex h-10 items-center"><Skeleton class="h-7 w-56" /></div>
      <div class="flex h-5 items-center"><Skeleton class="h-4 w-40" /></div>
    </div>
    <Skeleton class="h-[22px] w-20 rounded-full" />
    <div class="h-px w-full bg-border"></div>
    <div class="flex h-5 items-center gap-6">
      <Skeleton class="h-4 w-32" />
      <Skeleton class="h-4 w-56" />
    </div>
  </div>
  <Skeleton class="h-[445px] w-full rounded-xl" />
  <Skeleton class="h-64 w-full rounded-xl" />
</div>
