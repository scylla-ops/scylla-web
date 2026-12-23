<script lang="ts">
  import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
  import { jobQueries, WORKSPACE_JOBS_WINDOW } from '@base/features/jobs';
  import { pipelineQueries } from '@base/features/pipeline';
  import { can, Permission } from '@platform/authz';
  import { navigateTo, workspaceUrl } from '@platform/context';
  import { createQuery, isRetrying } from '@scylla/core-sdk';
  import { EmptyState, enter, ErrorState, StatusShape } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { Skeleton } from '@scylla/ui/primitives';
  import { isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { getRelativeTime } from '@shared/utils/date-utils.ts';
  import { getStatusConfig } from '@shared/utils/status-config.ts';
  import { notificationMessages as messages } from '../../messages/notifications.messages.ts';

  const SKELETON_ROWS = 4;

  interface Props {
    workspaceId: string;
    slug: string;
  }

  let { workspaceId, slug }: Props = $props();

  const jobs = createQuery(() => jobQueries.byWorkspace(workspaceId, true));
  const pipelines = createQuery(() => ({
    ...pipelineQueries.byWorkspace(workspaceId),
    enabled: can(Permission.LIST_PIPELINES_BY_WORKSPACE, { workspaceId }),
  }));

  const pipelineOf = (id: string) => pipelines.data?.items.find(pipeline => pipeline.id === id);

  const failed = $derived(
    (jobs.data?.items ?? []).filter(job => job.status === 'failed' && pipelineOf(job.pipelineId)),
  );

  const openJob = (pipelineId: string, jobId: string) => {
    const pipeline = pipelineOf(pipelineId);
    if (!pipeline) return;
    navigateTo(
      workspaceUrl(slug, `projects/${pipeline.projectId}/pipelines/${pipelineId}/jobs/${jobId}`),
    );
  };

  const loadFailed = $derived(isLoadFailed(jobs) || isLoadFailed(pipelines));
  const retrying = $derived(isRetrying(jobs) || isRetrying(pipelines));
  // Only the reads that failed: the pipelines are not read without their permission.
  const retry = () => {
    if (jobs.isError) void jobs.refetch();
    if (pipelines.isError) void pipelines.refetch();
  };
</script>

<!-- The skeleton has the rows of the list: a status of 18 px, the name, the time. -->
{#if (jobs.isLoading || pipelines.isLoading) && !loadFailed}
  <div class="flex flex-col" role="status" aria-busy="true">
    {#each { length: SKELETON_ROWS }, index (index)}
      <div class="flex h-8 items-center gap-2 px-2">
        <Skeleton class="size-[18px] shrink-0 rounded-full" />
        <Skeleton class="h-4 flex-1" />
        <Skeleton class="h-3 w-10 shrink-0" />
      </div>
    {/each}
  </div>
{:else if loadFailed}
  <ErrorState size="compact" message={t(messages.loadRunsFailed)} onRetry={retry} {retrying} />
{:else if failed.length === 0}
  <EmptyState
    size="compact"
    icon={CircleCheckIcon}
    title={t(messages.noFailedRun)}
    description={t(messages.noFailedRunHint(WORKSPACE_JOBS_WINDOW.pageSize))}
  />
{:else}
  <ul class="flex flex-col" in:enter>
    {#each failed as job (job.id)}
      <li>
        <button
          type="button"
          class="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-accent"
          onclick={() => openJob(job.pipelineId, job.id)}
        >
          <StatusShape state="failed" label={t(getStatusConfig('failed').label)} size={18} />
          <span class="min-w-0 flex-1 truncate">{pipelineOf(job.pipelineId)?.name}</span>
          <span class="shrink-0 text-xs text-muted-foreground">{getRelativeTime(job.createdAt)}</span>
        </button>
      </li>
    {/each}
  </ul>
{/if}
