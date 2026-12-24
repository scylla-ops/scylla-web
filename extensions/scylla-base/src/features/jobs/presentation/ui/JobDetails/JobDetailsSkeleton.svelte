<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
  import { createCompactContainer } from '@scylla/ui/state';
  import { t } from '@scylla/ui/i18n';
  import { jobsMessages } from '@base/features/jobs/presentation/messages/jobs.messages.ts';
  import { JOB_LOG_SPLIT_MIN_WIDTH_PX } from './JobLogWorkspace/job-log-workspace.state.svelte.ts';

  // As `JobLogWorkspace`: in a narrow box, a select of the nodes is above the log.
  const layout = createCompactContainer(JOB_LOG_SPLIT_MIN_WIDTH_PX);
</script>

<!-- The page of a job that loads, under its header: the nodes beside the log. -->
<div
  class="flex min-h-0 w-full flex-1 flex-col"
  role="status"
  aria-busy="true"
  aria-label={t(jobsMessages.loading)}
>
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
