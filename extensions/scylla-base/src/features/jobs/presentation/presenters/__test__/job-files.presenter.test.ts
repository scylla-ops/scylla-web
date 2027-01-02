import { describe, expect, it } from 'vitest';
import type {
  JobEntity,
  JobNodeExecution,
  NodeExecutionState,
  NodeFiles,
} from '@base/features/jobs/domain/entities/job.entity.ts';
import type { JobStatus } from '@shared/domain/structs/job-status.struct.ts';
import { jobFilesRows } from '../job-files.presenter.ts';

const DAY = '2027-02-01T12:00:00.000Z';
const START = '2027-01-02T12:00:00.000Z';

interface Case {
  status?: JobStatus;
  run?: Partial<JobNodeExecution>;
  entry?: Partial<NodeFiles>;
  limitBytes?: number;
}

/** The row of the node `build`, in a job of this status. */
const rowOf = ({ status = 'completed', run, entry, limitBytes = 1_000_000_000 }: Case) => {
  const job: JobEntity = {
    id: 'job-1',
    pipelineId: 'pipeline-1',
    status,
    nodes: [{ id: 'build', kind: 'run', deps: [], ports: [], keepsFiles: true }],
    nodeExecutions: run
      ? [{ id: 'build', state: 'completed', attempts: 1, maxAttempts: 1, ports: [], ...run }]
      : [],
    createdAt: START,
    updatedAt: START,
  };
  const nodes: NodeFiles[] = entry
    ? [{ nodeId: 'build', outcome: 'kept', sizeBytes: 14_300_000, missingPaths: [], ...entry }]
    : [];
  const [row] = jobFilesRows(job, { mode: 'on', limitBytes, nodes });
  return row;
};

describe('jobFilesRows', () => {
  it('has one row for each node that declares files, in the order of the nodes', () => {
    const node = (id: string, keepsFiles?: true) => ({
      id,
      kind: 'run' as const,
      deps: [],
      ports: [],
      keepsFiles,
    });
    const job: JobEntity = {
      id: 'job-1',
      pipelineId: 'pipeline-1',
      status: 'running',
      nodes: [node('b', true), node('lint'), node('a', true)],
      nodeExecutions: [],
      createdAt: START,
      updatedAt: START,
    };

    const rows = jobFilesRows(job, { mode: 'on', limitBytes: 0, nodes: [] });

    expect(rows.map(row => row.node)).toEqual(['b', 'a']);
  });

  it('gives the size of a kept zip, and its last day when the job ended', () => {
    expect(rowOf({ status: 'running', entry: {} })).toEqual({ node: 'build', size: '14.3 MB' });
    expect(rowOf({ entry: { expiresAt: DAY } })).toEqual({
      node: 'build',
      size: '14.3 MB',
      text: 'Until Feb 1, 2027',
      hint: expect.stringMatching(/^Deleted on February 1, 2027.*, or before if the server/),
    });
  });

  it('names each path with no file, with a zip and with none', () => {
    const missingPaths = ['coverage/**', 'dist'];
    const missing = 'No file found for coverage/**, dist';

    expect(rowOf({ entry: { expiresAt: DAY, missingPaths } })).toMatchObject({ size: '14.3 MB', missing });
    expect(rowOf({ entry: { outcome: 'no-file', sizeBytes: 0, missingPaths } })).toEqual({
      node: 'build',
      text: 'No file to keep',
      missing,
    });
  });

  it.each<[NodeFiles['outcome'], string, true | undefined]>([
    ['expired', 'Expired on Feb 1, 2027', undefined],
    ['removed-for-space', 'Deleted on Feb 1, 2027 to free space on the server', undefined],
    ['too-large', 'Not kept: the files of this job go above 1 GB', true],
    ['storage-full', 'Not kept: the server has no space left for files', true],
  ])('tells the outcome %s, with no download', (outcome, text, refused) => {
    const row = rowOf({ run: {}, entry: { outcome, deletedAt: DAY } });
    expect(row).toEqual({ node: 'build', text, ...(refused && { refused }) });
  });

  it('offers no zip and tells no limit when the instance keeps no file now', () => {
    expect(rowOf({ entry: {}, limitBytes: 0 })).toEqual({
      node: 'build',
      text: 'This instance does not keep files. The instance admin can turn this on.',
    });
    expect(rowOf({ entry: { outcome: 'too-large' }, limitBytes: 0 })).toEqual({
      node: 'build',
      text: 'Not kept: the files of this job are too large',
      refused: true,
    });
  });

  const WAITING = 'Ready when the node ends';
  const NOT_RUN = 'The node did not run';
  const STOPPED = 'Not kept: the node was stopped';
  const NOT_SENT = 'Not kept: the log of the node gives the reason';

  it.each<[JobStatus, NodeExecutionState, string | undefined, string]>([
    ['running', 'pending', undefined, WAITING],
    ['running', 'running', START, WAITING],
    ['running', 'unknown', START, WAITING],
    ['running', 'completed', START, NOT_SENT],
    ['failed', 'failed', START, NOT_SENT],
    ['failed', 'skipped', undefined, NOT_RUN],
    ['failed', 'skipped', START, STOPPED],
    ['cancelled', 'cancelled', START, STOPPED],
    ['cancelled', 'pending', undefined, NOT_RUN],
    ['orphaned', 'running', START, STOPPED],
    ['completed', 'unknown', START, NOT_SENT],
  ])('with nothing recorded, in a %s job with a %s node', (status, state, startedAt, text) => {
    const row = rowOf({ status, run: { state, startedAt } });
    expect(row.text).toBe(text);
    expect(row.refused).toBe(text === NOT_SENT ? true : undefined);
    expect(row.size).toBeUndefined();
  });

  it('reads an outcome that this build does not know as nothing recorded', () => {
    expect(rowOf({ run: {}, entry: { outcome: 'unknown' } }).text).toBe(NOT_SENT);
  });
});
