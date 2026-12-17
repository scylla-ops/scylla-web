<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { jobsMessages } from '@base/features/jobs/presentation/messages/jobs.messages.ts';
</script>

<!-- The page of a job that loads: the header, then the nodes beside the log. -->
<div
  class="flex h-full min-h-0 w-full flex-col gap-3"
  role="status"
  aria-busy="true"
  aria-label={t(jobsMessages.loading)}
>
  <div class="flex shrink-0 flex-col gap-2">
    <div class="flex h-10 items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <Skeleton class="h-7 w-64" />
        <Skeleton class="h-6 w-20" />
      </div>
      <div class="flex items-center gap-2">
        <Skeleton class="h-7 w-16" />
        <Skeleton class="h-7 w-16" />
        <Skeleton class="h-7 w-16" />
      </div>
    </div>
    <div class="flex h-4 items-center gap-3">
      <Skeleton class="h-3 w-12" />
      <Skeleton class="h-3 w-48" />
      <Skeleton class="h-3 w-12" />
      <Skeleton class="h-3 w-64" />
    </div>
  </div>
  <div class="flex min-h-0 flex-1 gap-3">
    <div class="flex w-[26%] shrink-0 flex-col gap-1 max-md:hidden">
      {#each Array.from({ length: 6 }) as _, index (index)}
        <Skeleton class="h-9 w-full" />
      {/each}
    </div>
    <Skeleton class="min-h-0 flex-1 rounded-xl" />
  </div>
</div>
