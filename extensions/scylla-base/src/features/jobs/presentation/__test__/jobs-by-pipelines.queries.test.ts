// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setDependencyRegistry } from '@scylla/core-sdk';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { runQueryFn } from '@test/queries.ts';
import type { JobEntity } from '@base/features/jobs/domain/entities/job.entity.ts';
import type { JobsRepository } from '@base/features/jobs/domain/repository/jobs.repository.ts';
import { jobsByPipelinesQueries } from '../jobs-by-pipelines.queries.ts';

const job = (id: string): JobEntity => ({
  id,
  pipelineId: 'pipeline-1',
  status: 'completed',
  nodes: [],
  nodeExecutions: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:01:00.000Z',
});

const listOf = (items: JobEntity[]) => ({
  items,
  pagination: {
    totalCount: items.length,
    page: 1,
    pageSize: 10,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  },
});

const grantEverything = () =>
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });

const grantNothing = () => permissionsStore.setState({ permissions: { scopes: [] } });

let repository: JobsRepository;

beforeEach(() => {
  repository = {
    getByPipelineId: vi.fn().mockResolvedValue(listOf([job('job-1')])),
    getByWorkspaceId: vi.fn(),
    getNewestByWorkspaceId: vi.fn(),
    getStats: vi.fn(),
    getById: vi.fn(),
    deleteById: vi.fn(),
    rerun: vi.fn(),
    cancel: vi.fn(),
    approve: vi.fn(),
    reject: vi.fn(),
    getFilesUrl: vi.fn(),
    tailLogs: vi.fn(),
  };
  setDependencyRegistry({ jobs: { jobsRepository: repository } });
});

afterEach(() => {
  setDependencyRegistry(null);
  permissionsStore.setState({ permissions: null });
});

describe('jobsByPipelinesQueries', () => {
  it('checks LIST_JOBS_BY_PIPELINE for itself, because the consumer entered on its own permission', () => {
    grantNothing();
    const { canListJobs, queries } = jobsByPipelinesQueries(['pipeline-1', 'pipeline-2']);

    expect(canListJobs).toBe(false);
    // One entry per pipeline, none of which asks: no denial toast per row.
    expect(queries).toHaveLength(2);
    expect(queries.every(query => query.enabled === false)).toBe(true);
  });

  it('reports loading, not denied, while the permissions are still unknown', () => {
    permissionsStore.setState({ permissions: null });
    const { canListJobs, combine } = jobsByPipelinesQueries(['pipeline-1']);

    expect(canListJobs).toBe(false);
    expect(combine([{ isLoading: false, isError: false }]).isJobsLoading).toBe(true);
  });

  it('asks for each pipeline once permitted, capped at the 30 bars of the history, with the total count', async () => {
    grantEverything();
    const { queries } = jobsByPipelinesQueries(['pipeline-1']);

    expect(queries[0].enabled).toBe(true);
    await expect(runQueryFn(queries[0])).resolves.toEqual({
      pipelineId: 'pipeline-1',
      jobs: [job('job-1')],
      totalCount: 1,
    });
    expect(repository.getByPipelineId).toHaveBeenCalledWith('pipeline-1', {
      page: 1,
      pageSize: 30,
    });
  });

  it('never reads the jobs of a pipeline that a delete takes away: the server refuses this read', () => {
    grantEverything();
    const { canListJobs, queries } = jobsByPipelinesQueries(
      ['pipeline-1', 'pipeline-2'],
      ['pipeline-1'],
    );

    expect(canListJobs).toBe(true);
    expect(queries.map(query => query.enabled)).toEqual([false, true]);
  });

  it('keys the combined map by pipeline id, skipping the ones that answered nothing', () => {
    grantEverything();
    const { combine } = jobsByPipelinesQueries(['pipeline-1', 'pipeline-2']);

    const { historyByPipelineId } = combine([
      {
        data: { pipelineId: 'pipeline-1', jobs: [job('job-1')], totalCount: 128 },
        isLoading: false,
        isError: false,
      },
      { isLoading: false, isError: false },
    ]);

    expect([...historyByPipelineId.keys()]).toEqual(['pipeline-1']);
    expect(historyByPipelineId.get('pipeline-1')).toEqual({
      jobs: [job('job-1')],
      totalCount: 128,
    });
  });

  it('reports the fan-out as failed when any one pipeline failed', () => {
    grantEverything();
    const { combine } = jobsByPipelinesQueries(['pipeline-1', 'pipeline-2']);

    expect(
      combine([
        { isLoading: false, isError: false },
        { isLoading: false, isError: true },
      ]).isJobsError,
    ).toBe(true);
  });

  it('resolves against the project the page is already scoped to, with no target passed', () => {
    contextStore.setState({
      workspace: { id: 'org-1', name: 'Acme', slug: null },
      project: { id: 'project-1', name: 'Acme project' },
    });

    permissionsStore.setState({
      permissions: {
        scopes: [
          {
            scope: PermissionScope.PROJECT,
            scopeId: 'project-1',
            access: { kind: 'restricted', permissions: [Permission.LIST_JOBS_BY_PIPELINE] },
          },
        ],
      },
    });

    expect(jobsByPipelinesQueries(['pipeline-1']).canListJobs).toBe(true);
  });
});
