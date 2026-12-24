import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { contextStore } from '@platform/context';
import { withQueryClient, withRegistry } from '@test/render.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { runMutationFn, runOnSuccess, runQueryFn } from '@test/queries.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type {
  PipelineEntity,
  PipelineMetadata,
} from '@base/features/pipeline/domain/entities/pipeline.entity.ts';
import type { PipelineRepository } from '@base/features/pipeline/domain/repository/pipeline.repository.ts';
import type { NodeTemplateEntity } from '@base/features/pipeline/domain/entities/node-template.entity.ts';
import {
  gitEventsMutations,
  pipelineMutations,
  pipelineQueries,
  nodeTemplateQueries,
  returnToProject,
} from '../pipeline.queries.ts';
import { SavePipelineUseCase } from '../../domain/use-cases/save-pipeline.use-case.ts';

const toastSuccess = vi.fn();
vi.mock('svelte-sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    warning: vi.fn(),
  },
}));

const pipeline = (overrides: Partial<PipelineEntity> = {}): PipelineEntity => ({
  id: 'pipeline-1',
  projectId: 'project-1',
  name: 'ci',
  nodes: [],
  ...overrides,
});

const metadata = (overrides: Partial<PipelineMetadata> = {}): PipelineMetadata => ({
  id: 'pipeline-1',
  projectId: 'project-1',
  name: 'ci',
  nodeCount: 2,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  origin: { source: 'editor', filePath: '', fileErrorCount: 0 },
  ...overrides,
});

const paginated = <T>(items: T[], totalCount = items.length) => ({
  items,
  pagination: {
    totalCount,
    page: 1,
    pageSize: 100,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  },
});

const templates: NodeTemplateEntity[] = [
  {
    id: 'make',
    name: 'make',
    nodeId: 'build',
    definition: { kind: 'exec', command: 'make', args: [], env: [] },
  },
];

let repository: Record<keyof PipelineRepository, ReturnType<typeof vi.fn>>;
let cache: ReturnType<typeof withQueryClient>;
let restoreRegistry: () => void;
let navigator: ReturnType<typeof installTestNavigator>;

beforeEach(() => {
  repository = {
    getMetadataByProjectId: vi.fn().mockResolvedValue(paginated([metadata()])),
    getMetadataByWorkspaceId: vi.fn().mockResolvedValue(paginated([metadata()])),
    getSummaries: vi.fn().mockResolvedValue({ items: [], total: 0, green: 0 }),
    deleteById: vi.fn().mockResolvedValue(undefined),
    run: vi.fn().mockResolvedValue(undefined),
    create: vi.fn().mockResolvedValue('pipeline-new'),
    getById: vi.fn().mockResolvedValue(pipeline()),
    getWithLayout: vi.fn().mockResolvedValue({ pipeline: pipeline(), layout: null }),
    edit: vi.fn().mockResolvedValue(pipeline()),
    setRunnerLabels: vi.fn().mockResolvedValue(pipeline()),
    saveLayout: vi.fn().mockResolvedValue(undefined),
    exportFile: vi.fn().mockResolvedValue({
      content: 'version = 1\n',
      path: '.scylla/pipelines/ci.toml',
    }),
    getFile: vi.fn().mockResolvedValue({ key: 'ci', content: 'version = 1' }),
    listFileKeys: vi.fn().mockResolvedValue([{ key: 'build', path: '.scylla/pipelines/build.yaml' }]),
    setGitEvents: vi.fn().mockResolvedValue({
      source: 'editor',
      filePath: '',
      fileErrorCount: 0,
      key: 'ci',
      gitEventsAllowedAt: '2026-11-25T10:00:00Z',
    }),
  };

  toastSuccess.mockClear();
  cache = withQueryClient();
  restoreRegistry = withRegistry({
    pipeline: {
      pipelineRepository: repository as unknown as PipelineRepository,
      savePipeline: new SavePipelineUseCase(repository as unknown as PipelineRepository),
      nodeTemplateRepository: { list: () => Promise.resolve(templates) },
    },
  });
  navigator = installTestNavigator({ pathname: '/acme/projects/project-1' });

  contextStore.setState({
    workspace: { id: null, name: null, slug: null },
    project: { id: null, name: null },
    pipeline: { id: null, name: null },
  });
});

afterEach(() => {
  cache.restore();
  restoreRegistry();
  navigator.restore();
});

describe('pipelineQueries.byProject', () => {
  it('reads the whole list of the project, the page cuts it', async () => {
    const options = pipelineQueries.byProject('project-1');

    await expect(runQueryFn(options)).resolves.toEqual([metadata()]);
    expect(repository.getMetadataByProjectId).toHaveBeenCalledWith('project-1', {
      page: 1,
      pageSize: Number.MAX_SAFE_INTEGER,
    });
  });

  it('has no page size in its key: a resize does not read the list again', () => {
    expect(pipelineQueries.byProject('project-1').queryKey).toEqual(
      pipelineQueries.byProject('project-1').queryKey,
    );
    expect(pipelineQueries.byProject('project-1').queryKey).toEqual([
      'pipelines',
      'project-1',
      undefined,
    ]);
  });

  it('does not query without a project', () => {
    expect(pipelineQueries.byProject('').enabled).toBe(false);
  });
});

describe('pipelineQueries.byWorkspace', () => {
  it('reads one page covering the whole workspace', async () => {
    await runQueryFn(pipelineQueries.byWorkspace('org-1'));
    expect(repository.getMetadataByWorkspaceId).toHaveBeenCalledWith('org-1', {
      page: 1,
      pageSize: 100,
    });
  });

  it('does not query for a null workspaceId', () => {
    expect(pipelineQueries.byWorkspace(null).enabled).toBe(false);
  });
});

describe('pipelineQueries.summaries', () => {
  it('reads the last 20 jobs of each pipeline, failing first, by default', async () => {
    await runQueryFn(pipelineQueries.summaries('org-1'));

    expect(repository.getSummaries).toHaveBeenCalledWith({
      workspaceId: 'org-1',
      runs: 20,
      order: 'failing-first',
      limit: 100,
    });
  });

  it('sits under the pipelines of the workspace, so that a change refreshes it', () => {
    expect(pipelineQueries.summaries('org-1').queryKey.slice(0, 3)).toEqual([
      'pipelines',
      'workspace',
      'org-1',
    ]);
  });

  it('stays idle with no workspace', () => {
    expect(pipelineQueries.summaries(null).enabled).toBe(false);
  });
});

describe('pipelineQueries.byId', () => {
  it('leaves the draft of the editor alone on a focus and on a reconnect', () => {
    const options = pipelineQueries.byId('pipeline-1');

    expect(options.refetchOnWindowFocus).toBe(false);
    expect(options.refetchOnReconnect).toBe(false);
  });

  it('fetches the whole pipeline, nodes included, with its saved places', async () => {
    await expect(runQueryFn(pipelineQueries.byId('pipeline-1'))).resolves.toEqual({
      pipeline: pipeline(),
      layout: null,
    });
    expect(repository.getWithLayout).toHaveBeenCalledWith('pipeline-1');
  });

  it('propagates a repository failure to TanStack Query', async () => {
    const error = new ScyllaError('boom');
    repository.getWithLayout.mockRejectedValue(error);

    await expect(runQueryFn(pipelineQueries.byId('pipeline-1'))).rejects.toBe(error);
  });
});

describe('pipelineQueries.fileExport', () => {
  it('reads the file of the pipeline in the format, under the key of the pipeline', async () => {
    const options = pipelineQueries.fileExport('pipeline-1', 'yaml');

    await expect(runQueryFn(options)).resolves.toEqual({
      content: 'version = 1\n',
      path: '.scylla/pipelines/ci.toml',
    });
    expect(repository.exportFile).toHaveBeenCalledWith('pipeline-1', 'yaml');
    expect(options.queryKey.slice(0, 2)).toEqual(['pipeline', 'pipeline-1']);
  });

  it('does not query without a pipeline', () => {
    expect(pipelineQueries.fileExport('', 'toml').enabled).toBe(false);
  });
});

describe('pipelineQueries.file', () => {
  it('reads the file at the ref, under the key of the pipeline: a save of the pipeline refreshes it', async () => {
    const ref = { kind: 'branch', name: 'feature/login' } as const;
    const options = pipelineQueries.file('pipeline-1', ref);

    await runQueryFn(options);

    expect(repository.getFile).toHaveBeenCalledWith('pipeline-1', ref);
    expect(options.queryKey.slice(0, 2)).toEqual(['pipeline', 'pipeline-1']);
  });

  it('gives each ref its own key, and no ref the key of the default branch', () => {
    const main = pipelineQueries.file('pipeline-1').queryKey;
    const tag = pipelineQueries.file('pipeline-1', { kind: 'tag', name: 'main' }).queryKey;
    const branch = pipelineQueries.file('pipeline-1', { kind: 'branch', name: 'main' }).queryKey;

    expect(new Set([main, tag, branch].map(key => JSON.stringify(key))).size).toBe(3);
  });

  it('does not query without a pipeline', () => {
    expect(pipelineQueries.file('').enabled).toBe(false);
  });
});

describe('pipelineQueries.fileKeys', () => {
  it('reads the keys of the files under the pipelines of the project: a write refreshes them', async () => {
    const options = pipelineQueries.fileKeys('p-1');

    expect(options.queryKey.slice(0, 2)).toEqual(['pipelines', 'p-1']);
    await expect(runQueryFn(options)).resolves.toEqual([
      { key: 'build', path: '.scylla/pipelines/build.yaml' },
    ]);
    expect(repository.listFileKeys).toHaveBeenCalledWith('p-1');
  });

  it('stays idle until the project takes its pipelines from the files', () => {
    expect(pipelineQueries.fileKeys('p-1', false).enabled).toBe(false);
    expect(pipelineQueries.fileKeys('').enabled).toBe(false);
  });
});

describe('gitEventsMutations.set', () => {
  it('gives the cached pipeline its new origin, keeps its document, and refreshes the lists', async () => {
    const saved = { pipeline: pipeline(), layout: null, origin: { source: 'editor' } };
    cache.queryClient.setQueryData(['pipeline', 'p-1'], saved);
    const invalidate = vi.spyOn(cache.queryClient, 'invalidateQueries');
    const options = gitEventsMutations.set('p-1');

    const origin = await runMutationFn(options, true);
    runOnSuccess(options, origin, true);

    expect(repository.setGitEvents).toHaveBeenCalledWith('p-1', true);
    const cached = cache.queryClient.getQueryData<{ pipeline: unknown; origin: unknown }>([
      'pipeline',
      'p-1',
    ]);
    expect(cached?.pipeline).toBe(saved.pipeline);
    expect(cached?.origin).toEqual(origin);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['pipelines'] });
    expect(toastSuccess).toHaveBeenCalledWith('Git events allowed');
  });
});

describe('pipelineMutations.create', () => {
  it("invalidates that project's list and leaves the return to the editor", () => {
    contextStore.setState({ project: { id: 'project-1', name: 'web' } });
    const invalidate = vi.spyOn(cache.queryClient, 'invalidateQueries');

    runOnSuccess(pipelineMutations.create(), { id: 'pipeline-new', detached: [] }, {
      projectId: 'project-1',
      name: 'ci',
      nodes: [],
    });

    expect(toastSuccess).toHaveBeenCalledWith('Pipeline created');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['pipelines', 'project-1'] });
    // The editor goes back once it holds no unsaved change, or its guard would ask to leave.
    expect(navigator.navigate).not.toHaveBeenCalled();
  });
});

describe('returnToProject', () => {
  it('goes back to the project in context', () => {
    contextStore.setState({ project: { id: 'project-1', name: 'web' } });

    returnToProject();

    expect(navigator.navigate).toHaveBeenCalled();
  });

  it('does not navigate without a project in context', () => {
    returnToProject();

    expect(navigator.navigate).not.toHaveBeenCalled();
  });
});

describe('pipelineMutations.update', () => {
  const edited = { id: 'pipeline-1', projectId: 'project-1', name: 'ci', nodes: [] };

  it('edits by id', async () => {
    await runMutationFn(pipelineMutations.update(), edited);
    expect(repository.edit).toHaveBeenCalledWith('pipeline-1', [], 'ci', undefined, undefined);
  });

  it('refuses a node id the server does not accept, in the words of the user, and sends nothing', async () => {
    const nodes = [
      { id: 'Run Tests', deps: [], env: [], kind: 'exec' as const, command: 'make', args: [] },
    ];

    await expect(runMutationFn(pipelineMutations.update(), { ...edited, nodes })).rejects.toThrow(
      'Fix the ID of these nodes before you save: Run Tests',
    );
    expect(repository.edit).not.toHaveBeenCalled();
  });

  it('names the nodes with an empty step, and sends nothing', async () => {
    const nodes = [
      { id: 'lint', deps: [], env: [], kind: 'script' as const, shell: 'sh' as const, script: '' },
      { id: 'test', deps: [], env: [], kind: 'exec' as const, command: '', args: [] },
    ];

    await expect(runMutationFn(pipelineMutations.update(), { ...edited, nodes })).rejects.toThrow(
      'Fix these nodes before you save: lint, test',
    );
    expect(repository.edit).not.toHaveBeenCalled();
  });

  it('writes the new name into the context at once, for the crumb', () => {
    contextStore.setState({ pipeline: { id: 'pipeline-1', name: 'old' } });

    runOnSuccess(
      pipelineMutations.update(),
      { id: 'pipeline-1', detached: [] },
      { ...edited, name: 'renamed' },
    );

    expect(contextStore.getState().pipeline).toEqual({ id: 'pipeline-1', name: 'renamed' });
  });

  it('keeps the context of another pipeline', () => {
    contextStore.setState({ pipeline: { id: 'other', name: 'other' } });

    runOnSuccess(
      pipelineMutations.update(),
      { id: 'pipeline-1', detached: [] },
      { ...edited, name: 'renamed' },
    );

    expect(contextStore.getState().pipeline).toEqual({ id: 'other', name: 'other' });
  });

  it('invalidates the project list and the single-pipeline entry, and leaves the return to the editor', () => {
    contextStore.setState({ project: { id: 'project-1', name: 'web' } });
    const invalidate = vi.spyOn(cache.queryClient, 'invalidateQueries');

    runOnSuccess(pipelineMutations.update(), { id: 'pipeline-1', detached: [] }, edited);

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['pipelines', 'project-1'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['pipeline', 'pipeline-1'] });
    expect(toastSuccess).toHaveBeenCalledWith('Pipeline edited');
    expect(navigator.navigate).not.toHaveBeenCalled();
  });
});

describe('pipelineMutations.saveLayout', () => {
  const moved = { nodes: { build: { x: 10, y: 20 } } };

  it('saves the places with no toast', async () => {
    await runMutationFn(pipelineMutations.saveLayout('pipeline-1'), moved);

    expect(repository.saveLayout).toHaveBeenCalledWith('pipeline-1', moved);
    expect(pipelineMutations.saveLayout('pipeline-1').meta).toEqual({ showsOwnError: true });
  });

  it('writes the places into the cache and does not refetch, so a draft stays', () => {
    const saved = pipeline();
    cache.queryClient.setQueryData(['pipeline', 'pipeline-1'], {
      pipeline: saved,
      layout: { start: { x: 1, y: 1 }, nodes: { test: { x: 3, y: 3 } } },
    });
    const invalidate = vi.spyOn(cache.queryClient, 'invalidateQueries');
    const { onMutate } = pipelineMutations.saveLayout('pipeline-1');

    void onMutate?.(moved, {} as never);

    expect(cache.queryClient.getQueryData(['pipeline', 'pipeline-1'])).toEqual({
      pipeline: saved,
      layout: { start: { x: 1, y: 1 }, nodes: { test: { x: 3, y: 3 }, build: { x: 10, y: 20 } } },
    });
    expect(invalidate).not.toHaveBeenCalled();
  });
});

describe('pipelineMutations.remove', () => {
  it('deletes by id, and invalidates every pipeline scope', async () => {
    await runMutationFn(pipelineMutations.remove(), 'pipeline-1');
    expect(repository.deleteById).toHaveBeenCalledWith('pipeline-1');

    const invalidate = vi.spyOn(cache.queryClient, 'invalidateQueries');
    runOnSuccess(pipelineMutations.remove(), undefined, 'pipeline-1');

    // The caller says it: a bulk delete shows one count.
    expect(toastSuccess).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['pipelines'] }));
  });

  it('takes the pipeline out of its list before any new read: nothing asks for its jobs', () => {
    const { queryClient } = cache;
    const summaries = { items: [], total: 0 };
    queryClient.setQueryData(['pipelines', 'p-1', undefined], [{ id: 'one' }, { id: 'two' }]);
    queryClient.setQueryData(['pipelines', 'workspace', 'w-1', 'summaries', {}], summaries);
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    runOnSuccess(pipelineMutations.remove(), undefined, 'one');

    expect(queryClient.getQueryData(['pipelines', 'p-1', undefined])).toEqual([{ id: 'two' }]);
    expect(queryClient.getQueryData(['pipelines', 'workspace', 'w-1', 'summaries', {}])).toBe(
      summaries,
    );
    expect(invalidate).not.toHaveBeenCalled();
  });
});

describe('pipelineMutations.duplicate', () => {
  it('reads the pipeline then saves a copy, its name still one word (<name>-copy)', async () => {
    repository.getWithLayout.mockResolvedValue({
      pipeline: pipeline({ name: 'ci', projectId: 'project-1', nodes: [] }),
      layout: null,
    });

    await runMutationFn(pipelineMutations.duplicate(), 'pipeline-1');

    expect(repository.getWithLayout).toHaveBeenCalledWith('pipeline-1');
    expect(repository.create).toHaveBeenCalledWith(
      { name: 'ci-copy', projectId: 'project-1', nodes: [] },
      undefined,
    );
  });

  it('gives the copy the places of the pipeline', async () => {
    const layout = { start: { x: 1, y: 2 }, nodes: {} };
    repository.getWithLayout.mockResolvedValue({
      pipeline: pipeline({ name: 'ci', projectId: 'project-1', nodes: [] }),
      layout,
    });

    await runMutationFn(pipelineMutations.duplicate(), 'pipeline-1');

    expect(repository.create).toHaveBeenCalledWith(expect.anything(), layout);
  });

  it('propagates a failure from the read node without ever calling create', async () => {
    const error = new ScyllaError('not found');
    repository.getWithLayout.mockRejectedValue(error);

    await expect(runMutationFn(pipelineMutations.duplicate(), 'pipeline-1')).rejects.toBe(error);
    expect(repository.create).not.toHaveBeenCalled();
  });
});

describe('pipelineMutations.run', () => {
  it('runs the pipeline and invalidates its jobs — the run creates one', async () => {
    await runMutationFn(pipelineMutations.run(), { pipelineId: 'pipeline-1' });
    expect(repository.run).toHaveBeenCalledWith('pipeline-1', undefined);

    const invalidate = vi.spyOn(cache.queryClient, 'invalidateQueries');
    runOnSuccess(pipelineMutations.run(), { needsContainer: false }, { pipelineId: 'pipeline-1' });

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['jobs', 'pipeline', 'pipeline-1'] });
  });

  it('runs at the ref that the user chose', async () => {
    const ref = { kind: 'sha', sha: 'a1b2c3d' } as const;
    await runMutationFn(pipelineMutations.run(), { pipelineId: 'pipeline-1', ref });
    expect(repository.run).toHaveBeenCalledWith('pipeline-1', ref);
  });

  it('says nothing on its own', () => {
    runOnSuccess(pipelineMutations.run(), { needsContainer: false }, { pipelineId: 'pipeline-1' });
    expect(toastSuccess).not.toHaveBeenCalled();
  });
});

describe('nodeTemplateQueries', () => {
  it('reads the templates from the module repository, once for the whole app', async () => {
    const options = nodeTemplateQueries.list();

    expect(options.staleTime).toBe(Infinity);
    expect(await runQueryFn(options)).toEqual(templates);
  });
});
