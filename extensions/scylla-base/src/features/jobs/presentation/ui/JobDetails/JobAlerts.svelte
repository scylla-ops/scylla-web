<script lang="ts">
  import CircleAlertIcon from '@lucide/svelte/icons/circle-alert';
  import ListXIcon from '@lucide/svelte/icons/list-x';
  import { unfold } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { cancelReasonOf } from '@shared/presentation/presenters/job-run.presenter.ts';
  import type { JobEntity } from '@base/features/jobs/domain/entities/job.entity.ts';
  import { jobGitMessages } from '@base/features/jobs/presentation/messages/job-git.messages.ts';
  import { jobsMessages } from '@base/features/jobs/presentation/messages/jobs.messages.ts';
  import { hasInvalidFile } from '@base/features/jobs/presentation/presenters/job-status.presenter.ts';
  import { createJobRunner } from './job-runner.state.svelte.ts';
  import InvalidFileAlert from './InvalidFileAlert.svelte';
  import JobApprovalBlock from './JobApprovalBlock.svelte';
  import UnfitRunnersAlert from './UnfitRunnersAlert.svelte';

  interface Props {
    job: JobEntity;
    /** Unset without `APPROVE_JOB`. */
    onApprove?: () => void;
    onReject?: () => void;
    isDeciding?: boolean;
  }

  let { job, onApprove, onReject, isDeciding = false }: Props = $props();

  const runner = createJobRunner(() => job.runnerId);
  /** A job that the server cancelled for a known reason: not a failure. */
  const cancelled = $derived(job.status === 'cancelled' && !!cancelReasonOf(job.cancelReason));
</script>

<!-- What the job waits for, or why it stopped: between the header and the log. -->
{#if job.status === 'awaiting_approval' && job.approval}
  <JobApprovalBlock
    approval={job.approval}
    provider={job.source?.provider}
    {onApprove}
    {onReject}
    deciding={isDeciding}
  />
{/if}

{#if job.status === 'pending' && job.unfitRunners}
  <UnfitRunnersAlert
    title={t(
      job.waitingReason === 'NO_AGENT_WITH_ARTIFACTS'
        ? jobGitMessages.unfitFilesTitle
        : jobGitMessages.unfitTitle,
    )}
    runners={job.unfitRunners}
    runnerHref={runner.hrefOf}
  />
{/if}

{#if hasInvalidFile(job) && job.fileErrors}
  <InvalidFileAlert errors={job.fileErrors} file={job.pipelineFile} />
{:else if cancelled}
  <!-- A full queue is not a failure: a neutral note, which unfolds when the job drops live. -->
  <div
    role="status"
    in:unfold
    data-part="queue-full"
    class="flex shrink-0 items-center gap-2.5 rounded-md border bg-muted/40 px-3.5 py-2.5"
  >
    <ListXIcon class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    <div class="min-w-0">
      <p class="text-sm font-medium text-foreground">{t(jobsMessages.queueFullTitle)}</p>
      <p class="mt-0.5 text-xs text-pretty text-muted-foreground">{t(jobsMessages.queueFullBody)}</p>
    </div>
  </div>
{:else if job.error}
  <div
    role="alert"
    class="flex shrink-0 items-center gap-2.5 rounded-md border border-destructive/40 bg-destructive-subtle px-3.5 py-2.5"
  >
    <CircleAlertIcon class="size-4 shrink-0 text-destructive" aria-hidden="true" />
    <div class="min-w-0">
      <p class="text-sm font-medium text-foreground">{t(jobsMessages.jobFailed)}</p>
      <p class="mt-0.5 font-mono text-xs break-words text-foreground">{job.error}</p>
    </div>
  </div>
{/if}
