import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import { getQueryClient } from '@scylla/core-sdk';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { JobEntity } from '../../domain/entities/job.entity.ts';
import JobsPage from './Jobs.page.svelte';

const job: JobEntity = {
  id: 'job-0000001',
  pipelineId: 'pipeline-1',
  status: 'completed',
  nodes: [],
  nodeExecutions: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const down = new ScyllaError('down', { code: 'INTERNAL' });
let getByPipelineId: ReturnType<typeof vi.fn>;
let teardown: Array<() => void> = [];

beforeEach(() => {
  getByPipelineId = vi.fn().mockResolvedValue({ items: [job] });
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({
      jobs: { jobsRepository: { getByPipelineId } },
      apps: { appsRepository: { listApps: vi.fn().mockResolvedValue([]) } },
    }),
  ];
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
});

afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

describe('JobsPage', () => {
  it('shows the error with its reason and a retry when the jobs do not load', async () => {
    getByPipelineId.mockRejectedValue(down);
    render(JobsPage, { pipelineId: 'pipeline-1' });

    const alert = await screen.findByRole('alert');

    expect(within(alert).getByText(down.userMessage())).toBeInTheDocument();
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    // The header stays, with its actions and no count.
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Jobs$/);
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
  });

  it('keeps the jobs when one of its polls fails', async () => {
    render(JobsPage, { pipelineId: 'pipeline-1' });
    const table = await screen.findByRole('table');
    getByPipelineId.mockRejectedValue(down);

    await getQueryClient().refetchQueries();

    expect(getByPipelineId).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    // The header and the job.
    expect(within(table).getAllByRole('row')).toHaveLength(2);
    expect(table).toBeInTheDocument();
  });
});
