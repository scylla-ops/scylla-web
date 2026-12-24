<script lang="ts">
  import WorkflowIcon from '@lucide/svelte/icons/workflow';
  import { repositoryLinkQueries } from '@base/features/integrations';
  import { can, Permission } from '@platform/authz';
  import { contextStore, scyllaNavigate } from '@platform/context';
  import { createQuery } from '@scylla/core-sdk';
  import {
    AddRow,
    EmptyState,
    ErrorState,
    ListSkeleton,
    PageFrame,
    PaginationSlot,
  } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { createMeasuredHeight, createSelection } from '@scylla/ui/state';
  import { toRune } from '@scylla/ui/stores';
  import { askAdminOf } from '@shared/presentation/messages/ask-admin.messages.ts';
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
  const context = toRune(contextStore);

  const area = createMeasuredHeight();
  const list = createMeasuredHeight();
  const selection = createSelection('pipelines');
  /** The height of `AddRow`. */
  const ADD_ROW_PX = 64;
  const showAddRow = $derived(
    canCreate &&
      !!dashboard.pipelines?.length &&
      !dashboard.pagination.paginationInfo?.hasNext &&
      selection.selectedIds.length === 0 &&
      // The height of the list, not of what scrolls: the row must not hide itself.
      area.height !== null &&
      list.height !== null &&
      area.height - list.height >= ADD_ROW_PX,
  );
</script>

<!-- The frame renders first and stays on an error: the table area's height decides how many rows show. -->
<PageFrame fill data-tour="pipelines" data-project-id={projectId}>
  <PipelineDashboardHeader
    numberOfPipelines={dashboard.pipelines ? dashboard.totalCount : undefined}
    pipelineIds={dashboard.pipelineIds}
    {projectId}
    repository={repositoryLink.data?.fullName}
  />

  <div
    {@attach dashboard.pagination.measure}
    {@attach area.measure}
    data-part="pipelines-area"
    class="relative -m-1 min-h-0 flex-1 overflow-auto p-1 max-sm:-m-2 max-sm:p-2"
  >
    <div class="relative pb-(--page-float)">
      {#if dashboard.pipelines && dashboard.pipelines.length > 0}
        <div {@attach list.measure} data-part="pipelines-list">
          <PipelineTable
            pipelines={dashboard.pipelines}
            historyByPipelineId={dashboard.historyByPipelineId}
            isJobsLoading={dashboard.isJobsLoading}
            isJobsError={dashboard.isJobsError}
            canListJobs={dashboard.canListJobs}
            {runPipeline}
            {runRequest}
          />
        </div>
        <AddRow
          label={t(pipelineMessages.newPipeline)}
          shown={showAddRow}
          onclick={() => scyllaNavigate.goToCreatePipeline()}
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
          description={canCreate
            ? t(pipelineMessages.noPipelinesBody)
            : t(askAdminOf(context().workspace.name ?? ''))}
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
