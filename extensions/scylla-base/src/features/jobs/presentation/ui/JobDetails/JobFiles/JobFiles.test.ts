import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { JobEntity, NodeFiles } from '@base/features/jobs/domain/entities/job.entity.ts';
import { JOB_QUERY_KEY } from '@base/features/jobs/presentation/jobs.query-keys.ts';
import JobFiles from './JobFiles.svelte';

const AT = '2027-01-02T12:00:00.000Z';

const kept = (nodeId: string): NodeFiles => ({
  nodeId,
  outcome: 'kept',
  sizeBytes: 14_300_000,
  expiresAt: '2027-02-01T12:00:00.000Z',
  missingPaths: [],
});

/** A job whose nodes declare files, each with a kept zip. */
const jobWith = (nodes: string[], files: Partial<JobEntity['files']> = {}): JobEntity => ({
  id: 'job-1',
  pipelineId: 'pipeline-1',
  status: 'completed',
  nodes: nodes.map(id => ({ id, kind: 'run', deps: [], ports: [], keepsFiles: true })),
  nodeExecutions: [],
  createdAt: AT,
  updatedAt: AT,
  files: { mode: 'on', limitBytes: 1_000_000_000, nodes: nodes.map(kept), ...files },
});

let cache: ReturnType<typeof withQueryClient>;
let restoreRegistry: () => void;
let getFilesUrl: Mock;
let click: Mock;

beforeEach(() => {
  cache = withQueryClient();
  getFilesUrl = vi.fn().mockResolvedValue('https://api.test/_artifacts/a-1?signature=ab');
  restoreRegistry = withRegistry({ jobs: { jobsRepository: { getFilesUrl } } });
  click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {}) as Mock;
});

afterEach(() => {
  click.mockRestore();
  restoreRegistry();
  cache.restore();
});

describe('JobFiles', () => {
  it('shows nothing for a job whose nodes declare no file', () => {
    const job = jobWith(['build']);
    render(JobFiles, {
      job: { ...job, nodes: [{ id: 'build', kind: 'run', deps: [], ports: [] }], files: undefined },
    });

    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });

  it.each([
    ['off', 'This instance does not keep files. The instance admin can turn this on.'],
    ['fork', 'The files of a job from a fork are not kept.'],
  ] as const)('says in one sentence why no file is kept: %s', (mode, text) => {
    render(JobFiles, { job: jobWith(['build'], { mode, nodes: [] }) });

    expect(screen.getByRole('region', { name: 'Files' })).toHaveTextContent(text);
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  });

  it('downloads the zip of a node from the link that the server gives', async () => {
    render(JobFiles, { job: jobWith(['build', 'test']) });

    await userEvent.click(screen.getByRole('button', { name: 'Download the files of test' }));

    expect(getFilesUrl).toHaveBeenCalledWith('job-1', 'test');
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect((click.mock.contexts[0] as HTMLAnchorElement).href).toBe(
      'https://api.test/_artifacts/a-1?signature=ab',
    );
  });

  it('asks for one link only while it waits, and keeps the focus on the button', async () => {
    getFilesUrl.mockReturnValue(new Promise(() => {}));
    render(JobFiles, { job: jobWith(['build']) });
    const button = screen.getByRole('button', { name: 'Download the files of build' });

    await userEvent.click(button);
    await userEvent.click(button);

    expect(getFilesUrl).toHaveBeenCalledTimes(1);
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute('aria-disabled', 'true');
  });

  it('reads the job again when the zip went in the meantime, and downloads nothing', async () => {
    const invalidate = vi.spyOn(cache.queryClient, 'invalidateQueries');
    getFilesUrl.mockRejectedValue(
      new ScyllaError('gone', { code: 'FAILED_PRECONDITION', reason: 'ARTIFACT_GONE', raw: true }),
    );
    render(JobFiles, { job: jobWith(['build']) });

    await userEvent.click(screen.getByRole('button', { name: 'Download the files of build' }));

    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: JOB_QUERY_KEY('job-1') }),
    );
    expect(click).not.toHaveBeenCalled();
  });

  it('gives a tab stop to a list that can scroll, and to no other', () => {
    const { unmount } = render(JobFiles, { job: jobWith(['a']) });
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    unmount();

    render(JobFiles, { job: jobWith(['a', 'b', 'c']) });
    const list = screen.getByRole('group', { name: 'Files' });
    expect(list).toHaveAttribute('tabindex', '0');
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
  });
});

describe('the error of a zip that went', () => {
  it('has a text of the app', () => {
    const error = new ScyllaError('gone', { code: 'FAILED_PRECONDITION', reason: 'ARTIFACT_GONE' });
    expect(error.mutationMessage()).toBe('These files are no longer on the server.');
  });
});
