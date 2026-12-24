import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { selectionStore } from '@scylla/ui/stores';
import type { JobsRepository } from '@base/features/jobs/domain/repository/jobs.repository.ts';
import JobsHeader from './JobsHeader.svelte';

const deleteById = vi.fn();

const grant = (permissions: Permission[] | 'all') =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        {
          scope: PermissionScope.SYSTEM,
          scopeId: '',
          access:
            permissions === 'all'
              ? { kind: 'fullControl' }
              : { kind: 'restricted', permissions },
        },
      ],
    },
  });

let cache: ReturnType<typeof withQueryClient>;
let restoreRegistry: () => void;

beforeEach(() => {
  deleteById.mockReset().mockResolvedValue(undefined);
  cache = withQueryClient();
  restoreRegistry = withRegistry({
    jobs: { jobsRepository: { deleteById } as unknown as JobsRepository },
  });
  selectionStore.setState({ selectedIds: {} });
  grant('all');
});

afterEach(() => {
  cache.restore();
  restoreRegistry();
  permissionsStore.setState({ permissions: null });
});

const props = (overrides: Record<string, unknown> = {}) => ({
  numberOfJobs: 3,
  jobIds: ['job-1', 'job-2', 'job-3'],
  pipelineId: 'pipeline-1',
  onRefresh: vi.fn(),
  ...overrides,
});

/** The main action of the confirmation of the bulk delete. */
const confirm = async () =>
  userEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
  );

describe('JobsHeader', () => {
  it('shows the job count and the pipeline id', () => {
    render(JobsHeader, props());

    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('pipeline-1')).toBeInTheDocument();
  });

  it('says in its text line that jobs wait for a runner', async () => {
    grant([Permission.RUN_PIPELINE]);
    render(JobsHeader, props({ hasPendingJobs: true }));

    const notice = await screen.findByText('Jobs wait for a runner.');
    const header = screen.getByRole('heading', { level: 1 }).closest('header')!;
    expect(header.querySelector('[data-part="page-header-meta"]')).toContainElement(notice);
  });

  it('Run calls onRun when the caller may run this pipeline', async () => {
    const onRun = vi.fn().mockResolvedValue(undefined);
    render(JobsHeader, props({ onRun }));

    await userEvent.click(screen.getByRole('button', { name: 'Run' }));

    expect(onRun).toHaveBeenCalled();
  });

  it('Run is disabled without RUN_PIPELINE, rather than absent', async () => {
    grant([Permission.DELETE_JOB]);
    const onRun = vi.fn();
    render(JobsHeader, props({ onRun }));

    const run = screen.getByRole('button', { name: 'Run' });
    expect(run).toHaveAttribute('aria-disabled', 'true');

    await userEvent.click(run);
    expect(onRun).not.toHaveBeenCalled();
  });

  it('the refresh button calls onRefresh, and says what it is while closed', async () => {
    const onRefresh = vi.fn();
    render(JobsHeader, props({ onRefresh }));

    await userEvent.click(screen.getByRole('button', { name: 'Refresh' }));

    expect(onRefresh).toHaveBeenCalled();
  });

  it('selecting all jobs and deleting them fans the delete out over every selected id', async () => {
    render(JobsHeader, props());

    await userEvent.click(screen.getByRole('button', { name: /select all/i }));
    await userEvent.click(screen.getByRole('button', { name: /delete/i }));
    await confirm();

    await vi.waitFor(() => expect(deleteById).toHaveBeenCalledTimes(3));
    expect(deleteById.mock.calls.map(([id]) => id)).toEqual(['job-1', 'job-2', 'job-3']);
  });

  it('the bulk-delete button is disabled without DELETE_JOB', async () => {
    grant([Permission.RUN_PIPELINE]);
    render(JobsHeader, props());

    await userEvent.click(screen.getByRole('button', { name: /select all/i }));

    expect(screen.getByRole('button', { name: /delete/i })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });
});
