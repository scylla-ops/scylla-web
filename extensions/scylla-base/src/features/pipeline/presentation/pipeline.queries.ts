import { tick } from 'svelte';
import { i18n } from '@lingui/core';
import { getModuleDomain, getQueryClient, mutationOptions, queryOptions } from '@scylla/core-sdk';
import { scyllaNavigate, contextStore } from '@platform/context';
import { JOBS_QUERY_KEY } from '@base/features/jobs';
import type { PaginationParams, PaginatedList } from '@scylla/ui/structs';
import { activeLocale, t } from '@scylla/ui/i18n';
import { toast } from '@scylla/ui/utils';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { ToastMessages } from '@shared/utils/toast-messages.ts';
import type {
  PipelineFileExport,
  PipelineMetadata,
  PipelineWithLayout,
} from '../domain/entities/pipeline.entity.ts';
import type { PipelineFileKey } from '../domain/structs/pipeline-key.struct.ts';
import type { CommitRef } from '../domain/structs/commit-ref.struct.ts';
import type { PipelineFile } from '../domain/structs/pipeline-file.struct.ts';
import type { PipelineFileFormat } from '../domain/structs/pipeline-file-format.struct.ts';
import { mergeLayouts, type PipelineLayout } from '../domain/structs/pipeline-layout.struct.ts';
import {
  InvalidPipelineError,
  type SavedPipeline,
  type SavePipelineInput,
} from '../domain/use-cases/save-pipeline.use-case.ts';
import type { NodeTemplateEntity } from '../domain/entities/node-template.entity.ts';
import type { PipelineModule } from '../pipeline.module.ts';
import { libraryMessages } from './messages/library.messages.ts';
import { pipelineMessages } from './messages/pipeline.messages.ts';
import { pipelineIssueText } from './presenters/pipeline-issue.presenter.ts';
import {
  CREATE_PIPELINE_MUTATION_KEY,
  WORKSPACE_PIPELINES_QUERY_KEY,
  PIPELINES_QUERY_KEY,
  PIPELINES_QUERY_ROOT,
  PIPELINE_EXPORT_QUERY_KEY,
  PIPELINE_FILE_KEYS_QUERY_KEY,
  PIPELINE_FILE_QUERY_KEY,
  PIPELINE_QUERY_KEY,
  PROJECT_PIPELINES_QUERY_ROOT,
  RUN_PIPELINE_MUTATION_KEY,
  NODE_TEMPLATES_QUERY_KEY,
  WORKSPACE_PIPELINE_SUMMARIES_QUERY_KEY,
  FRAGMENTS_QUERY_ROOT,
  FRAGMENT_LINKS_QUERY_KEY,
} from './pipeline.query-keys.ts';
import type {
  PipelineSummaryList,
  PipelineSummaryQuery,
} from '../domain/structs/pipeline-summary.struct.ts';

//todo: check about split this file into multiple .queries to improve readability

// Resolved per call: tests swap the registry.
const repository = () =>
  getModuleDomain<typeof PipelineModule.domain>('pipeline').pipelineRepository;

const savePipeline = () => getModuleDomain<typeof PipelineModule.domain>('pipeline').savePipeline;

const templateRepository = () =>
  getModuleDomain<typeof PipelineModule.domain>('pipeline').nodeTemplateRepository;

const currentProject = () => contextStore.getState().project;

/** One request for a project's whole list, on the overview pages. */
const PIPELINES_LOOKUP_PAGE: PaginationParams = { page: 1, pageSize: 100 };

const ALL_PIPELINES: PaginationParams = { page: 1, pageSize: Number.MAX_SAFE_INTEGER };

/** The entries of the root have several shapes: only a list of pipelines changes. */
const withoutPipeline = (list: unknown, pipelineId: string): unknown =>
  Array.isArray(list) && list.some(item => item?.id === pipelineId)
    ? list.filter(item => item?.id !== pipelineId)
    : list;

export const pipelineQueries = {
  /**
   * The whole list of a project. The server has no page numbers: the list is read whole anyway,
   * and the page cuts it, so a resize of the window changes the page without a request.
   */
  byProject: (projectId: string) =>
    queryOptions<PipelineMetadata[]>({
      queryKey: PIPELINES_QUERY_KEY(projectId),
      enabled: !!projectId,
      queryFn: async () =>
        (await repository().getMetadataByProjectId(projectId, ALL_PIPELINES)).items,
      staleTime: 5_000,
    }),

  /**
   * The pipelines of the workspace with their last jobs, failing first by default. Read again
   * each 30 s, as the design of the dashboard asks.
   */
  summaries: (
    workspaceId: string | null,
    shape: Omit<PipelineSummaryQuery, 'workspaceId'> = {
      runs: 20,
      order: 'failing-first',
      limit: 100,
    },
    enabled = true,
  ) =>
    queryOptions<PipelineSummaryList>({
      queryKey: WORKSPACE_PIPELINE_SUMMARIES_QUERY_KEY(workspaceId, shape),
      enabled: enabled && !!workspaceId,
      queryFn: () => repository().getSummaries({ workspaceId: workspaceId!, ...shape }),
      staleTime: 10_000,
      refetchInterval: 30_000,
    }),

  /**
   * Each pipeline of a few projects, with its last job: the cards of a batch on the projects
   * page, in one call. Scoped by the backend: a project that the caller cannot see gives no
   * pipeline. Refetched each 30 s, as `summaries`.
   */
  ofProjects: (workspaceId: string | null, projectIds: readonly string[]) =>
    queryOptions<PipelineSummaryList>({
      queryKey: WORKSPACE_PIPELINE_SUMMARIES_QUERY_KEY(workspaceId, { projectIds }),
      enabled: !!workspaceId && projectIds.length > 0,
      queryFn: () =>
        repository().getSummaries({
          workspaceId: workspaceId!,
          runs: 1,
          order: 'failing-first',
          limit: 100,
          allPages: true,
          projectIds,
        }),
      staleTime: 10_000,
      refetchInterval: 30_000,
    }),

  /** One call, scoped by the backend: nothing to gate here. */
  byWorkspace: (workspaceId: string | null) =>
    queryOptions<PaginatedList<PipelineMetadata>>({
      queryKey: WORKSPACE_PIPELINES_QUERY_KEY(workspaceId, PIPELINES_LOOKUP_PAGE),
      enabled: !!workspaceId,
      queryFn: () => repository().getMetadataByWorkspaceId(workspaceId!, PIPELINES_LOOKUP_PAGE),
      staleTime: 30_000,
    }),

  /** Every pipeline of a workspace, for a search: `byWorkspace` keeps a window of the list. */
  allOfWorkspace: (workspaceId: string | null) =>
    queryOptions<PaginatedList<PipelineMetadata>>({
      queryKey: WORKSPACE_PIPELINES_QUERY_KEY(workspaceId, ALL_PIPELINES),
      enabled: !!workspaceId,
      queryFn: () => repository().getMetadataByWorkspaceId(workspaceId!, ALL_PIPELINES),
      staleTime: 30_000,
    }),

  /** The document of the editor: a refetch would replace an unsaved draft. */
  byId: (pipelineId: string) =>
    queryOptions<PipelineWithLayout>({
      queryKey: PIPELINE_QUERY_KEY(pipelineId),
      enabled: !!pipelineId,
      queryFn: () => repository().getWithLayout(pipelineId),
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    }),

  /** Opened from the editor only, behind its own route guard and its own button check. */
  fileExport: (pipelineId: string, format: PipelineFileFormat) =>
    queryOptions<PipelineFileExport>({
      queryKey: PIPELINE_EXPORT_QUERY_KEY(pipelineId, format),
      enabled: !!pipelineId,
      queryFn: () => repository().exportFile(pipelineId, format),
      staleTime: 30_000,
    }),

  /**
   * The page of a file pipeline reads it, behind its own route guard. No ref: the default branch.
   * The page says why a file cannot be read (no file on the branch): no toast.
   */
  file: (pipelineId: string, ref?: CommitRef) =>
    queryOptions<PipelineFile>({
      queryKey: PIPELINE_FILE_QUERY_KEY(pipelineId, ref),
      enabled: !!pipelineId,
      queryFn: () => repository().getFile(pipelineId, ref),
      staleTime: 30_000,
      meta: { showsOwnError: true },
      // Another branch keeps the graph of the last one until its file comes.
      placeholderData: (previous: PipelineFile | undefined) => previous,
    }),

  /**
   * The keys of the pipeline files of a project of files, for the name of an editor pipeline.
   * The server stays the judge: a failed read shows nothing, and a save gives `PIPELINE_KEY_TAKEN`.
   */
  fileKeys: (projectId: string, enabled = true) =>
    queryOptions<PipelineFileKey[]>({
      queryKey: PIPELINE_FILE_KEYS_QUERY_KEY(projectId),
      enabled: enabled && !!projectId,
      queryFn: () => repository().listFileKeys(projectId),
      staleTime: 30_000,
      meta: { showsOwnError: true },
    }),
};

export interface UpdatePipelineInput extends SavePipelineInput {
  id: string;
}

/** No ref: an editor pipeline runs with no commit, a file pipeline at the head of the default branch. */
export interface RunPipelineInput {
  pipelineId: string;
  ref?: CommitRef;
}

/**
 * The opt-in of a workspace admin: the push, pull request and tag triggers of an editor pipeline
 * start runs in a project of files. The pipeline in the cache takes the new origin: its document
 * stays.
 */
export const gitEventsMutations = {
  set: (pipelineId: string) =>
    mutationOptions({
      mutationFn: (allowed: boolean) => repository().setGitEvents(pipelineId, allowed),
      onSuccess: (origin, allowed) => {
        const client = getQueryClient();
        client.setQueryData<PipelineWithLayout>(
          PIPELINE_QUERY_KEY(pipelineId),
          saved => saved && { ...saved, origin },
        );
        // The summaries give the Git kinds of an editor pipeline only with the opt-in.
        void client.invalidateQueries({ queryKey: PIPELINES_QUERY_ROOT });
        toast.success(
          i18n._(allowed ? pipelineMessages.gitEventsAllowed : pipelineMessages.gitEventsStopped),
        );
      },
    }),
};

/** Read by the editor only, behind its own route guard: nothing to gate here. */
export const nodeTemplateQueries = {
  list: () =>
    queryOptions<NodeTemplateEntity[]>({
      queryKey: NODE_TEMPLATES_QUERY_KEY(),
      queryFn: () => templateRepository().list(),
      staleTime: Infinity,
    }),
};

/** A pipeline the domain refuses gets the error toast of the app, in the language of the user. */
const save = async (input: SavePipelineInput): Promise<SavedPipeline> => {
  try {
    return await savePipeline().execute(input);
  } catch (error) {
    if (!(error instanceof InvalidPipelineError)) throw error;
    throw new ScyllaError(pipelineIssueText(error.issue), { code: error.code, cause: error });
  }
};

/**
 * Needs the name too: `goToProject` writes it into the context (the breadcrumb). The editor calls
 * it after a save, once it holds no unsaved change: else its guard would hold the navigation.
 */
export const returnToProject = () => {
  const { id, name } = currentProject();
  if (id && name) scyllaNavigate.goToProject(id, name);
};

export const pipelineMutations = {
  /**
   * With no toast: a lost place costs one position, and the Save button is for the nodes. It writes
   * the cache and does not invalidate it, because a refetch would replace an unsaved draft.
   */
  saveLayout: (pipelineId: string) =>
    mutationOptions({
      mutationFn: (layout: PipelineLayout) => repository().saveLayout(pipelineId, layout),
      onMutate: (layout: PipelineLayout) => {
        getQueryClient().setQueryData<PipelineWithLayout>(
          PIPELINE_QUERY_KEY(pipelineId),
          saved => saved && { ...saved, layout: mergeLayouts(saved.layout, layout) },
        );
      },
      meta: { showsOwnError: true },
    }),

  /**
   * Saves the labels of the runners at once, apart from the nodes. The editor keeps its document:
   * only the labels of the read pipeline change.
   */
  setRunnerLabels: (pipelineId: string) =>
    mutationOptions({
      mutationFn: (labels: readonly string[]) =>
        repository().setRunnerLabels(pipelineId, labels),
      onSuccess: pipeline => {
        getQueryClient().setQueryData<PipelineWithLayout>(
          PIPELINE_QUERY_KEY(pipelineId),
          saved =>
            saved && {
              ...saved,
              pipeline: { ...saved.pipeline, runnerLabels: pipeline.runnerLabels },
            },
        );
        toast.success(i18n._(pipelineMessages.runnerLabelsSaved));
      },
    }),

  create: () =>
    mutationOptions({
      mutationKey: CREATE_PIPELINE_MUTATION_KEY,
      mutationFn: (pipeline: Omit<SavePipelineInput, 'id'>) => save(pipeline),
      onSuccess: (_, { projectId }) => {
        toast.success(i18n._(ToastMessages.PIPELINE_CREATE));
        void getQueryClient().invalidateQueries({
          queryKey: PROJECT_PIPELINES_QUERY_ROOT(projectId),
        });
      },
    }),

  /** With `links`, the fragments that the pipeline links are saved with its nodes. */
  update: () =>
    mutationOptions({
      mutationFn: (pipeline: UpdatePipelineInput) =>
        save({ ...pipeline, workspaceId: contextStore.getState().workspace.id ?? undefined }),
      onSuccess: ({ detached }, { id, projectId, name, links }) => {
        const queryClient = getQueryClient();
        // The crumb and the search bar read the stored name: show the new one at once.
        const { pipeline, setPipeline } = contextStore.getState();
        if (pipeline.id === id) setPipeline(id, name);
        if (links) {
          void queryClient.invalidateQueries({ queryKey: FRAGMENT_LINKS_QUERY_KEY(id) });
          // The library counts the pipelines that use each fragment.
          void queryClient.invalidateQueries({ queryKey: FRAGMENTS_QUERY_ROOT });
        }
        // Every list of the pipelines (project, workspace, summaries) shows the new name.
        void queryClient.invalidateQueries({ queryKey: PIPELINES_QUERY_ROOT });
        void queryClient.invalidateQueries({ queryKey: PROJECT_PIPELINES_QUERY_ROOT(projectId) });
        void queryClient.invalidateQueries({ queryKey: PIPELINE_QUERY_KEY(id) });
        toast.success(i18n._(ToastMessages.PIPELINE_UPDATE));
        if (detached.length) {
          const blocks = new Intl.ListFormat(activeLocale(), { type: 'unit' }).format(detached);
          toast.warning(t(libraryMessages.blocksDetached(blocks)));
        }
      },
    }),

  /** The caller says that it is done: a bulk delete shows one count, not one message for each one. */
  remove: () =>
    mutationOptions({
      mutationFn: (pipelineId: string) => repository().deleteById(pipelineId),
      onSuccess: async (_, pipelineId) => {
        const client = getQueryClient();
        // The page reads the jobs of each pipeline of its list, and the server refuses this read for
        // a deleted one: the pipeline leaves the list first, then the lists are read again.
        client.setQueriesData<unknown>({ queryKey: PIPELINES_QUERY_ROOT }, (list: unknown) =>
          withoutPipeline(list, pipelineId),
        );
        await tick();
        void client.invalidateQueries({ queryKey: PIPELINES_QUERY_ROOT });
      },
    }),

  /** The backend has no duplicate: read the pipeline, then create a copy of its nodes. */
  duplicate: () =>
    mutationOptions({
      mutationFn: async (pipelineId: string) => {
        const { pipeline, layout } = await repository().getWithLayout(pipelineId);

        await save({
          projectId: pipeline.projectId,
          name: i18n._(pipelineMessages.copyOf(pipeline.name)),
          nodes: pipeline.nodes,
          ...(layout && { layout }),
        });
      },
      onSuccess: () => {
        void getQueryClient().invalidateQueries({ queryKey: PIPELINES_QUERY_ROOT });
        toast.success(i18n._(ToastMessages.PIPELINE_DUPLICATE));
        returnToProject();
      },
    }),

  /** No toast here: `run-pipeline.state.svelte.ts` decides it from the runners. */
  run: () =>
    mutationOptions({
      mutationKey: RUN_PIPELINE_MUTATION_KEY,
      mutationFn: ({ pipelineId, ref }: RunPipelineInput) => repository().run(pipelineId, ref),
      onSuccess: (_data, { pipelineId }) => {
        void getQueryClient().invalidateQueries({ queryKey: JOBS_QUERY_KEY(pipelineId) });
      },
    }),
};
