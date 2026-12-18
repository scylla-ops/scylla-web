<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
</script>

<!-- The header of the account that loads: the avatar, the name (an `h1`: 30 px, 40 px from
  640 px) and the email line, above the line of `AccountHeader`. -->
<div
  data-part="account-skeleton-header"
  class="skeleton-frame flex items-center gap-4 border-b pb-6"
  aria-hidden="true"
>
  <Skeleton class="size-12 shrink-0 rounded-full" />
  <div class="flex min-w-0 flex-col gap-1">
    <div class="flex h-[30px] items-center sm:h-10"><Skeleton class="h-6 w-56 sm:h-7" /></div>
    <div class="flex h-5 items-center"><Skeleton class="h-4 w-40" /></div>
  </div>
</div>
