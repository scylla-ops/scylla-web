<script lang="ts">
  import TimerIcon from '@lucide/svelte/icons/timer';
  import { scyllaNavigate } from '@platform/context';
  import { createMutation, createQuery } from '@scylla/core-sdk';
  import {
    ConfirmOperationAlertDialog,
    CopyableText,
    DataTable,
    enter,
  } from '@scylla/ui';
  import { createDialogTarget, createNow, createSelection } from '@scylla/ui/state';
  import { t } from '@scylla/ui/i18n';
  import { toast } from '@scylla/ui/utils';
  import {
    calculateExecutionDuration,
    formatDuration,
    getRelativeTime,
    NO_VALUE,
  } from '@shared/utils/date-utils.ts';
  import type { JobEntity } from '@base/features/jobs/domain/entities/job.entity.ts';
  import { isActiveStatus, isFinishedStatus } from '@shared/domain/structs/job-status.struct.ts';
  import { MAX_JOBS_PER_REPORT_CALL, vcsReportQueries } from '@base/features/integrations';
  import { jobMutations } from '@base/features/jobs/presentation/jobs.queries.ts';
  import { worstTone } from '@base/features/jobs/presentation/presenters/job-report.presenter.ts';
  import JobActions from './JobActions/JobActions.svelte';
  import JobSource from './JobSource/JobSource.svelte';
  import JobStatus from './JobStatus/JobStatus.svelte';
  import JobTimeline from './JobTimeline/JobTimeline.svelte';
  import { jobColumns } from './jobs-table.columns.ts';
  import { jobsMessages } from '@base/features/jobs/presentation/messages/jobs.messages.ts';

  interface Props {
    /** The jobs of the page. */
    jobs: JobEntity[];
    pipelineId: string;
    /** A job of the list, on any page, has a commit: the columns stay when the page changes. */
    withSource: boolean;
  }

  let { jobs, pipelineId, withSource }: Props = $props();

  const selection = createSelection('jobs');
  const deleteJob = createMutation(() => jobMutations.remove(pipelineId));
  const rerunJob = createMutation(() => jobMutations.rerun(pipelineId));
  const cancelJob = createMutation(() => jobMutations.cancel(pipelineId));

  const deleting = createDialogTarget<string>();

  // One clock for the table, stopped when nothing runs.
  const now = createNow(() => jobs.some(job => isActiveStatus(job.status)));

  const confirmDelete = () => {
    const jobId = deleting.current;
    if (!jobId) return;

    deleting.close();
    deleteJob
      .mutateAsync(jobId)
      // `select` is a toggle: it drops a selected row, and would select another one.
      .then(() => {
        if (selection.selectedIds.includes(jobId)) selection.select(jobId);
        toast.success(t(jobsMessages.deleted));
      })
      .catch(() => {
        // The global mutation handler toasts the error.
      });
  };

  const durationOf = (job: JobEntity) => {
    void now.value;
    return calculateExecutionDuration(job.startedAt, job.finishedAt);
  };

  const shortId = (job: JobEntity) => job.id.slice(-8);

  const REPORTS_POLL_MS = 5000;

  // One call for the reports of the jobs with a commit on this page.
  const sourceJobIds = $derived(jobs.filter(job => job.source).map(job => job.id));
  // Changes when a job that the call covers changes status: the reports are read again at once.
  // The ids are sorted and cut like the ones of the query.
  const reportsVersion = $derived(
    jobs
      .filter(job => job.source)
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      .slice(0, MAX_JOBS_PER_REPORT_CALL)
      .map(job => `${job.id}:${job.status}`)
      .join(','),
  );
  const reports = createQuery(() => ({
    ...vcsReportQueries.byJobs(sourceJobIds, true, reportsVersion),
    refetchInterval: query =>
      jobs.some(job => job.source && isActiveStatus(job.status)) ||
      query.state.data?.some(entry =>
        entry.reports.some(report => report.state === 'sending' || report.state === 'retrying'),
      )
        ? REPORTS_POLL_MS
        : false,
  }));
  const toneOf = (job: JobEntity) =>
    worstTone(reports.data?.find(entry => entry.jobId === job.id)?.reports ?? []);

  const columns = $derived(
    jobColumns(
      {
        status: statusCell,
        id: idCell,
        source: sourceCell,
        timeline: timelineCell,
        created: createdCell,
        actions: actionsCell,
      },
      { withSource },
    ),
  );
</script>

{#snippet statusCell(job: JobEntity)}
  <JobStatus {job} />
{/snippet}

{#snippet idCell(job: JobEntity)}
  <!-- The card aligns the root of a cell to the top: this box keeps the ID and
    its button on one line. -->
  <div>
    <CopyableText
      value={job.id}
      display={shortId(job)}
      copyLabel={t(jobsMessages.copyId)}
      copyButtonClass="in-[tr]:size-6"
    />
  </div>
{/snippet}

{#snippet sourceCell(job: JobEntity)}
  {#if job.source}
    <JobSource source={job.source} reportTone={toneOf(job)} />
  {:else}
    <span class="text-sm text-muted-foreground">{NO_VALUE}</span>
  {/if}
{/snippet}

{#snippet timelineCell(job: JobEntity)}
  <JobTimeline
    nodeExecutions={job.nodeExecutions}
    onSelectNode={nodeId => scyllaNavigate.goToJobDetails(pipelineId, job.id, { nodeId })}
  />
{/snippet}

{#snippet createdCell(job: JobEntity)}
  {@const duration = durationOf(job)}
  <!-- Two lines in a row, one in a card. A job that has not started has no duration. The card
    aligns the root of a cell to the top: the box keeps the two texts on one line. -->
  <div>
    <div class="flex items-center gap-x-2 whitespace-nowrap in-[tr]:flex-col in-[tr]:items-start">
      <span class="text-sm">{getRelativeTime(job.createdAt)}</span>
      {#if duration !== null}
        <span class="flex items-center gap-1 text-xs text-muted-foreground tabular-nums" in:enter>
          <TimerIcon class="size-3 shrink-0" aria-hidden="true" />
          <span aria-hidden="true">{formatDuration(duration)}</span>
          <span class="sr-only">{t(jobsMessages.nodeDuration(formatDuration(duration)))}</span>
        </span>
      {/if}
    </div>
  </div>
{/snippet}

{#snippet actionsCell(job: JobEntity)}
  <JobActions
    jobId={job.id}
    name={shortId(job)}
    onView={event => {
      event.stopPropagation();
      scyllaNavigate.goToJobDetails(pipelineId, job.id);
    }}
    onDelete={event => {
      event.stopPropagation();
      deleting.open(job.id);
    }}
    onRerun={isFinishedStatus(job.status)
      ? event => {
          event.stopPropagation();
          rerunJob.mutate(job.id);
        }
      : undefined}
    isRerunning={rerunJob.isPending}
    onCancel={isFinishedStatus(job.status)
      ? undefined
      : event => {
          event.stopPropagation();
          cancelJob.mutate(job.id);
        }}
    isCancelling={cancelJob.isPending}
  />
{/snippet}

<DataTable
  {columns}
  data={jobs}
  onRowClick={row => selection.select(row.original.id)}
  getRowId={(job, index) => job.id || String(index)}
  isRowSelected={job => selection.selectedIds.includes(job.id)}
/>

<ConfirmOperationAlertDialog
  open={deleting.current !== null}
  onOpenChange={open => {
    if (!open) deleting.close();
  }}
  onContinue={confirmDelete}
  title={t(jobsMessages.deleteJobTitle)}
  continueLabel={t(jobsMessages.delete)}
  description={t(jobsMessages.deleteJobBody(deleting.shown ?? ''))}
/>
