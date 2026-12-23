<script module lang="ts">
  /** If the last list of each pipeline had the Source column: its next skeleton expects the same. */
  const lastWithSource: Record<string, boolean | undefined> = {};
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import ListChecksIcon from '@lucide/svelte/icons/list-checks';
  import PlayIcon from '@lucide/svelte/icons/play';
  import { loadNoRunnersBanner } from '@base/features/apps';
  import { can, Permission } from '@platform/authz';
  import { createQuery, isRetrying } from '@scylla/core-sdk';
  import { EmptyState, ErrorState, ListSkeleton, PaginationSlot } from '@scylla/ui';
  import { createPagination } from '@scylla/ui/state';
  import { pageOf } from '@scylla/ui/structs';
  import { t } from '@scylla/ui/i18n';
  import { ScyllaError } from '@shared/utils/scylla-error.ts';
  import { jobQueries } from '../jobs.queries.ts';
  import JobsHeader from './JobsHeader/JobsHeader.svelte';
  import JobsTable from './jobs-table/JobsTable.svelte';
  import { jobSkeletonCard } from './jobs-table/jobs-table.columns.ts';
  import { jobsMessages } from '../messages/jobs.messages.ts';
  import type { JobFilter } from '../../domain/entities/job.entity.ts';

  interface Props {
    /** Passed by `PipelineJobsRoute`: `pipeline` owns this route (the Run action). */
    pipelineId?: string;
    onRun?: () => Promise<void>;
    /** Only the jobs that match. */
    filter?: JobFilter;
    /** Under the header: the controls of the filter, given by the owner of the route. */
    toolbar?: Snippet;
  }

  let { pipelineId, onRun, filter, toolbar }: Props = $props();

  const pagination = createPagination({ responsive: true });

  const jobsQuery = createQuery(() =>
    jobQueries.byPipeline(pipelineId ?? '', pagination.paginationParams, { filter }),
  );

  const retrying = $derived(isRetrying(jobsQuery));

  // The whole list, cut here: a new page size is a new slice, not a new request.
  const page = $derived(
    jobsQuery.data && pagination.isPageSizeReady
      ? pageOf(jobsQuery.data, pagination.paginationParams)
      : undefined,
  );

  const filtered = $derived(!!filter && Object.values(filter).some(value => value !== undefined));
  // A filter that matches nothing is not a pipeline with no run: no Run there.
  const runFirst = $derived(
    onRun && !filtered && can(Permission.RUN_PIPELINE)
      ? { label: t(jobsMessages.run), icon: PlayIcon, onSelect: () => void onRun() }
      : undefined,
  );

  const jobs = $derived(page?.items);

  const withSource = $derived(
    jobsQuery.data
      ? jobsQuery.data.some(job => job.source)
      : (lastWithSource[pipelineId ?? ''] ?? false),
  );
  $effect(() => {
    if (jobsQuery.data && pipelineId) lastWithSource[pipelineId] = withSource;
  });

  // Clamps the page when the last row of the last page is deleted.
  $effect(() => {
    pagination.updatePaginationInfo(page?.pagination);
  });

  const errorMessage = $derived(
    jobsQuery.error instanceof ScyllaError
      ? jobsQuery.error.userMessage()
      : t(jobsMessages.loadError),
  );
</script>

{#if !pipelineId}
  <ErrorState message={t(jobsMessages.pipelineIdMissing)} />
{:else if jobsQuery.isError || retrying}
  <ErrorState message={errorMessage} onRetry={() => void jobsQuery.refetch()} {retrying} />
{:else}
  <!-- The frame renders first: the table area's height decides how many rows show. -->
  <div class="flex flex-col gap-4 w-full h-full min-h-0">
    <JobsHeader
      numberOfJobs={jobs ? (pagination.paginationInfo?.totalCount ?? jobs.length) : undefined}
      jobIds={jobs?.map(job => job.id) ?? []}
      {pipelineId}
      onRefresh={() => void jobsQuery.refetch()}
      {onRun}
    />

    {@render toolbar?.()}

    <!-- A loader from the barrel. Nothing shows until it loads: the banner is advisory. -->
    {#await loadNoRunnersBanner() then banner}
      <banner.default hasPendingJobs={jobs?.some(job => job.status === 'pending') ?? false} />
    {/await}

    <div {@attach pagination.measure} class="relative -m-1 min-h-0 flex-1 overflow-auto p-1">
      <div class="relative">
        {#if jobs && jobs.length > 0}
          <JobsTable {jobs} {pipelineId} {withSource} />
        {:else if !jobs}
          <ListSkeleton
            variant="table"
            rows={pagination.pageSize}
            {...jobSkeletonCard(withSource)}
          />
        {:else}
          <EmptyState
            icon={ListChecksIcon}
            title={t(jobsMessages.noJobsFound)}
            description={filtered ? undefined : t(jobsMessages.noJobsBody)}
            action={runFirst}
          />
        {/if}
      </div>
    </div>

    <PaginationSlot
      paginationInfo={pagination.paginationInfo}
      onPageChange={page => pagination.setPage(page)}
    />
  </div>
{/if}
