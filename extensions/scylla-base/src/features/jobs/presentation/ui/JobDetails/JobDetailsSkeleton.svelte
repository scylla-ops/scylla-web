<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
  import { createCompactContainer } from '@scylla/ui/state';
  import { t } from '@scylla/ui/i18n';
  import { jobsMessages } from '@base/features/jobs/presentation/messages/jobs.messages.ts';
  import { JOB_LOG_SPLIT_MIN_WIDTH_PX } from './JobLogWorkspace/job-log-workspace.state.svelte.ts';

  // As `JobLogWorkspace`: in a narrow box, a select of the nodes is above the log.
  const layout = createCompactContainer(JOB_LOG_SPLIT_MIN_WIDTH_PX);
</script>

<!--
  The page of a job that loads: the header, then the nodes beside the log. The header rows wrap
  as the real ones (`JobHeader`): the title, the id badge (38 px) and the status (34 px), then
  the buttons, then the facts.
-->
<div
  class="flex h-full min-h-0 w-full flex-col gap-3"
  role="status"
  aria-busy="true"
  aria-label={t(jobsMessages.loading)}
>
  <div data-part="job-skeleton-header" class="flex shrink-0 flex-col gap-2">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
        <div class="flex h-[30px] items-center sm:h-10"><Skeleton class="h-6 w-12 sm:h-7" /></div>
        <Skeleton class="h-[38px] w-[309px] max-w-full rounded-full" />
        <Skeleton class="h-[34px] w-48 rounded-full" />
      </div>
      <div class="flex items-center gap-2"><Skeleton class="h-7 w-[105px]" /></div>
    </div>
    <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
      <div class="flex h-4 items-center"><Skeleton class="h-3 w-8" /></div>
      <div class="flex h-4 items-center"><Skeleton class="h-3 w-60" /></div>
    </div>
  </div>
  <div
    {@attach layout.measure}
    data-part="job-skeleton-workspace"
    class="flex min-h-0 min-w-0 flex-1 flex-col gap-2"
  >
    {#if layout.isCompact}
      <Skeleton class="h-8 w-full shrink-0 rounded-lg" />
      <Skeleton class="min-h-0 flex-1 rounded-xl" />
    {:else}
      <div class="flex min-h-0 flex-1 gap-3">
        <div class="flex w-[26%] shrink-0 flex-col gap-1">
          {#each Array.from({ length: 6 }) as _, index (index)}
            <Skeleton class="h-9 w-full" />
          {/each}
        </div>
        <Skeleton class="min-h-0 flex-1 rounded-xl" />
      </div>
    {/if}
  </div>
</div>
