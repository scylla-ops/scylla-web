import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { cardLayoutWidthOf } from '@scylla/ui';
import { selectionStore } from '@scylla/ui/stores';
import {
  findFloating,
  openContextMenu,
  render,
  withQueryClient,
  withRegistry,
} from '@test/render.ts';
import { expectLeftColumns } from '@test/table.ts';
import { PermissionScope, permissionsStore } from '@platform/authz';
import type { JobReports, VcsReport } from '@base/features/integrations';
import type { JobEntity, JobSource } from '@base/features/jobs/domain/entities/job.entity.ts';
import JobsTable from './JobsTable.svelte';
import { jobColumns, jobSkeletonCard, type JobCells } from './jobs-table.columns.ts';

const toastSuccess = vi.hoisted(() => vi.fn());
vi.mock('svelte-sonner', () => ({ toast: { success: toastSuccess, error: vi.fn() } }));

const source = (overrides: Partial<JobSource> = {}): JobSource => ({
  provider: 'github',
  repository: 'acme/api',
  repositoryUrl: '',
  sha: '9f8e7d6c5b4a9f8e7d6c5b4a9f8e7d6c5b4a9f8e',
  commitUrl: '',
  branch: 'feature/login',
  tag: '',
  pullRequests: [
    { number: 42, title: '', url: '' },
    { number: 45, title: '', url: '' },
  ],
  fromFork: false,
  forkRepository: '',
  authorLogin: 'lea-martin',
  authorAvatarUrl: '',
  title: 'Refactor session store',
  event: 'pull_request',
  ...overrides,
});

const job = (id: string, overrides: Partial<JobEntity> = {}): JobEntity => ({
  id,
  pipelineId: 'pipeline-1',
  status: 'completed',
  nodes: [],
  nodeExecutions: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:01:00.000Z',
  ...overrides,
});

const notSent = (jobId: string): VcsReport => ({
  jobId,
  provider: 'github',
  mode: 'check_run',
  context: 'scylla/build',
  state: 'not_sent',
  sentState: '',
  attempts: 10,
  error: 'boom',
  externalUrl: '',
});

let cache: ReturnType<typeof withQueryClient>;
let restoreRegistry: () => void;
let listByJobs: ReturnType<typeof vi.fn>;
let deleteById: ReturnType<typeof vi.fn>;
let cancel: ReturnType<typeof vi.fn>;
// True once the server has the last state of the reports.
let ended = false;

beforeEach(() => {
  ended = false;
  cache = withQueryClient();
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
  toastSuccess.mockClear();
  cancel = vi.fn(() => Promise.resolve());
  deleteById = vi.fn(() => Promise.resolve());
  listByJobs = vi.fn((ids: string[]) =>
    Promise.resolve(
      ids.map((jobId): JobReports => ({
        jobId,
        reports: [ended ? { ...notSent(jobId), state: 'sent' } : notSent(jobId)],
        noReportReason: '',
      })),
    ),
  );
  restoreRegistry = withRegistry({
    integrations: { vcsReportRepository: { listByJobs, retry: vi.fn() } },
    jobs: { jobsRepository: { deleteById, cancel } },
  });
});

afterEach(() => {
  // Unmounted first: the table still reads the ResizeObserver of the test.
  cleanup();
  vi.unstubAllGlobals();
  cache.restore();
  restoreRegistry();
  permissionsStore.setState({ permissions: null });
  selectionStore.setState({ selectedIds: {} });
});

describe('JobsTable', () => {
  it('puts each column at the left', () => {
    const jobs = [job('job-1', { source: source(), startedAt: '2026-01-01T00:00:00.000Z' })];
    render(JobsTable, { jobs, pipelineId: 'pipeline-1', withSource: true });

    expectLeftColumns();
  });

  it('shows the commit of each job in a Source column, with the state of its report', async () => {
    render(JobsTable, {
      jobs: [job('job-1', { source: source() }), job('job-2')],
      pipelineId: 'pipeline-1',
      withSource: true,
    });

    expect(screen.getByRole('columnheader', { name: 'Source' })).toBeInTheDocument();
    const row = screen.getByRole('row', { name: /Refactor session store/ });
    expect(within(row).getByText('9f8e7d6')).toBeInTheDocument();
    expect(within(row).getByText('feature/login')).toBeInTheDocument();
    expect(within(row).getByText('#42')).toBeInTheDocument();
    expect(within(row).getByText('#45')).toBeInTheDocument();
    expect(await within(row).findByRole('img', { name: 'Report not sent' })).toBeInTheDocument();
    expect(listByJobs).toHaveBeenCalledWith(['job-1']);
  });

  it('updates the report icon when a job of the list ends, with no reload', async () => {
    const { rerender } = render(JobsTable, {
      jobs: [job('job-1', { source: source(), status: 'running' })],
      pipelineId: 'pipeline-1',
      withSource: true,
    });
    expect(await screen.findByRole('img', { name: 'Report not sent' })).toBeInTheDocument();

    ended = true;
    await rerender({
      jobs: [job('job-1', { source: source(), status: 'completed' })],
      pipelineId: 'pipeline-1',
      withSource: true,
    });

    expect(await screen.findByRole('img', { name: 'Report sent' })).toBeInTheDocument();
  });

  it('puts the commit on two lines: the title, then the SHA with the state of its report, the ref and the PRs', async () => {
    render(JobsTable, {
      jobs: [job('job-1', { source: source() })],
      pipelineId: 'pipeline-1',
      withSource: true,
    });

    expect(screen.getByText('Refactor session store')).toHaveAttribute(
      'data-hint',
      'Refactor session store',
    );
    const sha = screen.getByText('9f8e7d6');
    expect(await within(sha).findByRole('img', { name: 'Report not sent' })).toBeInTheDocument();
    const line = sha.parentElement as HTMLElement;
    expect(within(line).getByText('feature/login')).toBeInTheDocument();
    expect(within(line).getByText('#42')).toBeInTheDocument();
    // No gap between the two lines: they fit in the 36 px of a row.
    expect(line.parentElement).toHaveClass('flex-col');
    expect(line.parentElement?.className).not.toMatch(/\bgap-/);
  });

  it('fits a 900 px container with the Source column, so the page does not scroll sideways', () => {
    render(JobsTable, {
      jobs: [job('job-1', { source: source() })],
      pipelineId: 'pipeline-1',
      withSource: true,
    });

    expect(parseFloat(screen.getByRole('table').style.minWidth)).toBeLessThanOrEqual(900);
  });

  it('shows the branch of a fork with the owner of the fork', () => {
    render(JobsTable, {
      jobs: [
        job('job-1', {
          status: 'awaiting_approval',
          source: source({ fromFork: true, forkRepository: 'octocat/api', branch: 'patch-1' }),
        }),
      ],
      pipelineId: 'pipeline-1',
      withSource: true,
    });

    expect(screen.getByText('octocat:patch-1')).toBeInTheDocument();
    expect(screen.getByText('Waiting for approval')).toBeInTheDocument();
  });

  it('puts the status and its reason alone on the top line of a card, and the ID in the bottom line', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly callback: ResizeObserverCallback) {}
        observe() {
          this.callback([{ contentRect: { width: 343 } } as ResizeObserverEntry], this);
        }
        unobserve() {}
        disconnect() {}
      },
    );
    const { container } = render(JobsTable, {
      jobs: [job('01a28626-1057-778e', { status: 'pending' })],
      pipelineId: 'pipeline-1',
      withSource: false,
    });

    const card = container.querySelector<HTMLElement>('[data-slot="data-table-card"]')!;
    const top = within(card.firstElementChild as HTMLElement);
    expect(top.getByText('Pending')).toBeInTheDocument();
    expect(top.getByText('queued: waiting for a runner')).toBeInTheDocument();
    expect(top.queryByText('057-778e')).not.toBeInTheDocument();
    const bottom = within(card.querySelector('dl')!);
    expect(bottom.getByText('Job ID')).toBeInTheDocument();
    expect(bottom.getByText('057-778e')).toBeInTheDocument();
    expect(bottom.getByRole('button', { name: 'Copy ID' })).toBeInTheDocument();
    // The card aligns the root of a cell to the top: the line of the ID and its button is in a box.
    const line = bottom.getByText('057-778e').parentElement;
    expect(line).toHaveClass('items-center');
    expect(line?.parentElement?.parentElement?.tagName).toBe('DD');
  });

  it('shows how long a job ran under the time of its creation, and nothing before it starts', () => {
    render(JobsTable, {
      jobs: [
        job('job-ended', {
          startedAt: '2026-01-01T00:00:00.000Z',
          finishedAt: '2026-01-01T00:01:12.000Z',
        }),
        job('job-waits', { status: 'pending' }),
      ],
      pipelineId: 'pipeline-1',
      withSource: false,
    });

    expect(screen.queryByRole('columnheader', { name: 'Duration' })).not.toBeInTheDocument();
    const created = screen
      .getAllByRole('row')
      .slice(1)
      .map(row => within(row).getAllByRole('cell').at(-2)!);
    const duration = within(created[0]).getByText('Duration: 1 min 12 s');
    expect(duration).toHaveClass('sr-only');
    // The two lines take the 36 px of a row: there is no gap between them.
    const lines = duration.parentElement!.parentElement!;
    expect(lines.children).toHaveLength(2);
    expect(lines).toHaveClass('in-[tr]:flex-col');
    expect(lines.className).not.toMatch(/\bgap(-y)?-\d/);
    expect(created[1].querySelector('svg')).toBeNull();
    expect(within(created[1]).queryByText(/^Duration/)).not.toBeInTheDocument();
  });

  it('gives the free width to the status first, up to the room of the longest label', () => {
    for (const withSource of [false, true]) {
      const status = jobColumns({} as JobCells, { withSource })[0];
      expect(status).toMatchObject({ minSize: 148, size: 236 });
    }
  });

  it('gives the skeleton the width where these columns become cards, and one line more with Source', () => {
    for (const withSource of [false, true]) {
      expect(jobSkeletonCard(withSource)).toEqual({
        rowClass: withSource
          ? 'h-[210px] @min-[400px]:h-[184px]'
          : 'h-[160px] @min-[400px]:h-[134px]',
        cardsBelow: cardLayoutWidthOf(jobColumns({} as JobCells, { withSource })),
      });
    }
  });

  it('keeps the Source column on a page with no commit, when a job of another page has one', () => {
    render(JobsTable, { jobs: [job('job-1')], pipelineId: 'pipeline-1', withSource: true });

    expect(screen.getByRole('columnheader', { name: 'Source' })).toBeInTheDocument();
    expect(listByJobs).not.toHaveBeenCalled();
  });

  describe('the delete of a job from its row', () => {
    const selected = () => selectionStore.getState().selectedIds.jobs;
    const pickDelete = async (answer: string) => {
      render(JobsTable, {
        jobs: [job('job-1'), job('job-2')],
        pipelineId: 'pipeline-1',
        withSource: false,
      });
      await userEvent.click(screen.getByRole('button', { name: 'Actions for job-1' }));
      await userEvent.click(await findFloating('menuitem', 'Delete'));
      await userEvent.click(await screen.findByRole('button', { name: answer }));
    };

    it.each([
      ['drops the job from the selection, and keeps the others', ['job-1', 'job-2'], ['job-2']],
      ['selects nothing when the job was not selected', ['job-2'], ['job-2']],
    ])('%s', async (_, before, after) => {
      selectionStore.setState({ selectedIds: { jobs: before } });
      let end = () => {};
      deleteById.mockReturnValue(new Promise<void>(resolve => (end = resolve)));

      await pickDelete('Delete');
      await waitFor(() => expect(deleteById).toHaveBeenCalledWith('job-1'));
      expect(selected()).toEqual(before);

      end();
      await waitFor(() => expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('Job deleted'));
      expect(selected()).toEqual(after);
    });

    it.each(['Cancel', 'Delete'])('keeps the job in the text while the dialog closes (%s)', async answer => {
      render(JobsTable, { jobs: [job('job-1')], pipelineId: 'pipeline-1', withSource: false });
      await userEvent.click(screen.getByRole('button', { name: 'Actions for job-1' }));
      await userEvent.click(await findFloating('menuitem', 'Delete'));
      const dialog = await screen.findByRole('alertdialog');
      const text = dialog.textContent;

      await userEvent.click(within(dialog).getByRole('button', { name: answer }));

      expect(text).toContain('Job job-1, its logs and its files will be deleted.');
      expect(dialog.textContent).toBe(text);
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    });

    it('keeps the selection when the person cancels, and when the call fails', async () => {
      selectionStore.setState({ selectedIds: { jobs: ['job-1'] } });
      await pickDelete('Cancel');
      expect(deleteById).not.toHaveBeenCalled();
      expect(selected()).toEqual(['job-1']);

      cleanup();
      deleteById.mockRejectedValue(new Error('refused'));
      await pickDelete('Delete');
      await waitFor(() => expect(deleteById).toHaveBeenCalledOnce());
      await new Promise(resolve => setTimeout(resolve));
      expect(selected()).toEqual(['job-1']);
    });
  });

  it('says that a job is cancelled', async () => {
    render(JobsTable, {
      jobs: [{ ...job('job-1'), status: 'running' }],
      pipelineId: 'pipeline-1',
      withSource: false,
    });

    await userEvent.click(screen.getByRole('button', { name: 'Actions for job-1' }));
    await userEvent.click(await findFloating('menuitem', 'Cancel the job'));

    await waitFor(() => expect(cancel).toHaveBeenCalledWith('job-1'));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('Job cancelled'));
  });

  it('has no Source column and reads no report when no job has a commit', () => {
    render(JobsTable, { jobs: [job('job-1')], pipelineId: 'pipeline-1', withSource: false });

    expect(screen.queryByRole('columnheader', { name: 'Source' })).not.toBeInTheDocument();
    expect(listByJobs).not.toHaveBeenCalled();
  });

  describe('the context menu of a row', () => {
    const rowOfJob = () => screen.getAllByRole('row')[1];
    const show = () =>
      render(JobsTable, { jobs: [job('job-1')], pipelineId: 'pipeline-1', withSource: false });

    it('holds the actions of the job, the delete last', async () => {
      show();

      expect(await openContextMenu(rowOfJob())).toEqual(['View', 'Re-run', 'Copy ID', 'Delete']);
    });

    it('holds no action that writes for a reader', async () => {
      permissionsStore.setState({ permissions: { scopes: [] } });
      show();

      expect(await openContextMenu(rowOfJob())).toEqual(['View', 'Copy ID']);
    });

    it('asks to confirm the delete, as the kebab menu does', async () => {
      show();

      await openContextMenu(rowOfJob());
      await userEvent.click(await findFloating('menuitem', 'Delete'));

      expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    });
  });
});
