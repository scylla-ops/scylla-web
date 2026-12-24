<script lang="ts">
  import WorkflowIcon from '@lucide/svelte/icons/workflow';
  import { repositoryLinkQueries } from '@base/features/integrations';
  import { can, Permission } from '@platform/authz';
  import { scyllaNavigate } from '@platform/context';
  import { createQuery } from '@scylla/core-sdk';
  import { EmptyState, ErrorState, ListSkeleton, PageFrame, PaginationSlot } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import {
    createPipelineDashboard,
  } from './pipeline-dashboard.state.svelte.ts';
  import { createRunPipeline } from '@base/features/pipeline/presentation/ui/run-pipeline.state.svelte.ts';
  import { createRunRequest } from '@base/features/pipeline/presentation/ui/RunPipelineDialog/run-request.state.svelte.ts';
  import RunPipelineDialog from '@base/features/pipeline/presentation/ui/RunPipelineDialog/RunPipelineDialog.svelte';
  import { pipelineMessages } from '@base/features/pipeline/presentation/messages/pipeline.messages.ts';
  import PipelineDashboardHeader from './PipelineDashboardHeader.svelte';
  import StarterCards from './StarterCards.svelte';
  import PipelineTable from '../PipelineTable/PipelineTable.svelte';
  import {
    PIPELINE_SKELETON_CARD,
    PIPELINE_SKELETON_ROW_PX,
  } from '../PipelineTable/pipeline-table.columns.ts';

  interface Props {
    projectId?: string;
  }

  let { projectId }: Props = $props();

  const dashboard = createPipelineDashboard(() => projectId ?? '');
  const runPipeline = createRunPipeline();
  const runRequest = createRunRequest({ projectId: () => projectId ?? '', runPipeline });
  const repositoryLink = createQuery(() => repositoryLinkQueries.byProject(projectId ?? ''));
  const canCreate = $derived(can(Permission.CREATE_PIPELINE, { projectId }));
</script>

<!-- The frame renders first and stays on an error: the table area's height decides how many rows show. -->
<PageFrame fill data-tour="pipelines" data-project-id={projectId}>
  <PipelineDashboardHeader
    numberOfPipelines={dashboard.pipelines ? dashboard.totalCount : undefined}
    pipelineIds={dashboard.pipelineIds}
    {projectId}
    repository={repositoryLink.data?.fullName}
  />

  <div {@attach dashboard.pagination.measure} class="relative -m-1 min-h-0 flex-1 overflow-auto p-1">
    <div class="relative">
      {#if dashboard.pipelines && dashboard.pipelines.length > 0}
        <PipelineTable
          pipelines={dashboard.pipelines}
          historyByPipelineId={dashboard.historyByPipelineId}
          isJobsLoading={dashboard.isJobsLoading}
          isJobsError={dashboard.isJobsError}
          canListJobs={dashboard.canListJobs}
          {runPipeline}
          {runRequest}
        />
      {:else if dashboard.failure}
        <ErrorState {...dashboard.failure} />
      {:else if !dashboard.pipelines}
        <ListSkeleton
          variant="table"
          rows={dashboard.pagination.pageSize}
          rowHeight={PIPELINE_SKELETON_ROW_PX}
          rowClass={PIPELINE_SKELETON_CARD}
        />
      {:else}
        <EmptyState
          icon={WorkflowIcon}
          title={t(pipelineMessages.noPipelines)}
          description={t(pipelineMessages.noPipelinesBody)}
          action={canCreate
            ? {
                label: t(pipelineMessages.newPipeline),
                onSelect: () => scyllaNavigate.goToCreatePipeline(),
              }
            : undefined}
        >
          {#if canCreate && projectId}
            <StarterCards {projectId} />
          {/if}
        </EmptyState>
      {/if}
    </div>
  </div>

  <PaginationSlot
    paginationInfo={dashboard.pagination.paginationInfo}
    onPageChange={page => dashboard.pagination.setPage(page)}
    pageSizeChoice={dashboard.pagination.pageSizeChoice}
    onPageSizeChange={dashboard.setPageSize}
  />
</PageFrame>

<RunPipelineDialog request={runRequest} />
