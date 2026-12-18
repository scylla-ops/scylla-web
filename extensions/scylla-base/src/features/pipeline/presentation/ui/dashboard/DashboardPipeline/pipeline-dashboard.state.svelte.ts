import { untrack } from 'svelte';
import { createQueries, createQuery, isRetrying } from '@scylla/core-sdk';
import { jobsByPipelinesQueries, type PipelineHistory } from '@base/features/jobs';
import { createSearchParams } from '@platform/context';
import { userState } from '@platform/user-state';
import { createPagination } from '@scylla/ui/state';
import { pageOf, type PageSizeChoice } from '@scylla/ui/structs';
import { t } from '@scylla/ui/i18n';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { pipelineMessages } from '@base/features/pipeline/presentation/messages/pipeline.messages.ts';
import { pipelineQueries } from '@base/features/pipeline/presentation/pipeline.queries.ts';
import { pipelinePageSize } from '@base/features/pipeline/presentation/pipeline-page-size.user-state.ts';

type HistoryResult = {
  data?: PipelineHistory & { pipelineId: string };
  isLoading: boolean;
  isError: boolean;
};

/** The `page` of the URL: a page number, or 1 for anything else. */
const pageOfSearch = (value: string): number => {
  const page = Number(value);
  return Number.isInteger(page) && page > 1 ? page : 1;
};

/**
 * One page of pipelines, each with its recent runs. The history needs `LIST_JOBS_BY_PIPELINE`:
 * read `canListJobs`. The page is in the URL (`?page=`), the rows per page are a choice of the
 * person: `auto` fits the rows to the height of the list.
 */
export const createPipelineDashboard = (projectId: () => string) => {
  const search = createSearchParams(['page']);
  const savedPageSize = pipelinePageSize.read();
  const pagination = createPagination({
    responsive: true,
    // A row is 80 px high, and 2 px from the next one.
    rowHeight: 82,
    initialPage: pageOfSearch(search.values.page),
    initialPageSize: savedPageSize === 'auto' ? undefined : savedPageSize,
  });

  let hasPicked = false;
  // On a new browser, the choice comes with the answer of the server, after the first paint.
  void userState.whenLoaded().then(() => {
    const saved = pipelinePageSize.read();
    if (!hasPicked && saved !== pagination.pageSizeChoice) pagination.setPageSize(saved);
  });

  const setPageSize = (choice: PageSizeChoice) => {
    hasPicked = true;
    pagination.setPageSize(choice);
    pipelinePageSize.save(choice);
  };

  // The whole list, cut here: a new page size is a new slice, not a new request.
  const pipelinesQuery = createQuery(() => pipelineQueries.byProject(projectId()));
  // The error of the list stays on screen while its new try runs.
  const retrying = $derived(isRetrying(pipelinesQuery));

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

  // A copied link or a reload opens the same page. Page 1 leaves the URL clean.
  $effect(() => {
    const shown = pagination.paginationInfo?.page;
    if (shown === undefined) return;
    const next = shown > 1 ? String(shown) : '';
    if (untrack(() => search.values.page) !== next) search.write({ page: next });
  });

  const fanOut = $derived(jobsByPipelinesQueries(pipelineIds));
  const jobResults = createQueries(() => ({ queries: fanOut.queries }));

  /** Folded here, not in the `combine`: the Svelte binding empties a combined `Map`. */
  const jobs = $derived(fanOut.combine([...jobResults] as HistoryResult[]));

  return {
    pagination,
    setPageSize,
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
      return pipelinesQuery.isError || retrying;
    },
    get isRetrying() {
      return retrying;
    },
    retry() {
      void pipelinesQuery.refetch();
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
