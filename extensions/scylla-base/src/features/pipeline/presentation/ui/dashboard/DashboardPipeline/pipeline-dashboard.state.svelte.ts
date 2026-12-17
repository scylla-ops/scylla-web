import { createQueries, createQuery } from '@scylla/core-sdk';
import { jobsByPipelinesQueries, type PipelineHistory } from '@base/features/jobs';
import { createPagination } from '@scylla/ui/state';
import { pageOf } from '@scylla/ui/structs';
import { t } from '@scylla/ui/i18n';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { pipelineMessages } from '@base/features/pipeline/presentation/messages/pipeline.messages.ts';
import { pipelineQueries } from '@base/features/pipeline/presentation/pipeline.queries.ts';

type HistoryResult = {
  data?: PipelineHistory & { pipelineId: string };
  isLoading: boolean;
  isError: boolean;
};

/** One page of pipelines, each with its recent runs. The history needs `LIST_JOBS_BY_PIPELINE`: read `canListJobs`. */
export const createPipelineDashboard = (projectId: () => string) => {
  // A row is 80 px high, and 2 px from the next one.
  const pagination = createPagination({ responsive: true, rowHeight: 82 });

  // The whole list, cut here: a new page size is a new slice, not a new request.
  const pipelinesQuery = createQuery(() => pipelineQueries.byProject(projectId()));

  const page = $derived(
    pipelinesQuery.data && pagination.isPageSizeReady
      ? pageOf(pipelinesQuery.data, pagination.paginationParams)
      : undefined,
  );
  const pipelines = $derived(page?.items);
  const pipelineIds = $derived(pipelines?.map(pipeline => pipeline.id) ?? []);

  // Clamps the page when the last row of the last page is deleted.
  $effect(() => {
    pagination.updatePaginationInfo(page?.pagination);
  });

  const fanOut = $derived(jobsByPipelinesQueries(pipelineIds));
  const jobResults = createQueries(() => ({ queries: fanOut.queries }));

  /** Folded here, not in the `combine`: the Svelte binding empties a combined `Map`. */
  const jobs = $derived(fanOut.combine([...jobResults] as HistoryResult[]));

  return {
    pagination,
    get pipelines() {
      return pipelines;
    },
    get pipelineIds() {
      return pipelineIds;
    },
    get totalCount() {
      return pagination.paginationInfo?.totalCount ?? pipelineIds.length;
    },
    get isError() {
      return pipelinesQuery.isError;
    },
    get errorMessage() {
      return pipelinesQuery.error instanceof ScyllaError
        ? pipelinesQuery.error.userMessage()
        : t(pipelineMessages.loadError);
    },
    get historyByPipelineId() {
      return jobs.historyByPipelineId;
    },
    get isJobsLoading() {
      return jobs.isJobsLoading;
    },
    get isJobsError() {
      return jobs.isJobsError;
    },
    get canListJobs() {
      return fanOut.canListJobs;
    },
  };
};

export type PipelineDashboard = ReturnType<typeof createPipelineDashboard>;
