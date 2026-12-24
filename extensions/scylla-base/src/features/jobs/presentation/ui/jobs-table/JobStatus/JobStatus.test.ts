import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/svelte';
import { render } from '@test/render.ts';
import type { JobEntity } from '@base/features/jobs/domain/entities/job.entity.ts';
import type { JobStatus as Status } from '@shared/domain/structs/job-status.struct.ts';
import JobStatus from './JobStatus.svelte';

const job = (status: Status, overrides: Partial<JobEntity> = {}): JobEntity => ({
  id: 'job-1',
  pipelineId: 'pipeline-1',
  status,
  nodes: [],
  nodeExecutions: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:01:00.000Z',
  ...overrides,
});

describe('JobStatus', () => {
  it('shows the status label', () => {
    render(JobStatus, { job: job('completed') });
    expect(screen.getByText('Success')).toBeInTheDocument();
  });

  it('adds a "queued" hint only for a pending job', () => {
    render(JobStatus, { job: job('pending') });
    expect(screen.getByText('queued: waiting for a runner')).toBeInTheDocument();
  });

  it('keeps the hint on one line in a row, and wraps it in a card', () => {
    render(JobStatus, { job: job('pending') });
    expect(screen.getByText('queued: waiting for a runner')).toHaveClass(
      'whitespace-normal',
      'in-[tr]:whitespace-nowrap',
    );
  });

  it('cuts a label that is longer than its box with an ellipsis, and gives the whole text in its title', () => {
    render(JobStatus, { job: job('awaiting_approval') });
    const label = screen.getByText('Waiting for approval');
    expect(label).toHaveClass('truncate');
    expect(label).toHaveAttribute('data-hint', 'Waiting for approval');
    expect(label.closest('[data-slot="badge"]')).toHaveClass('max-w-full');
  });

  it('gives the color of the status to the fill, and keeps its text neutral', () => {
    render(JobStatus, { job: job('failed') });
    const badge = screen.getByText('Failed').closest('[data-slot="badge"]');
    expect(badge).toHaveClass('bg-status-failed/15', 'text-foreground');
  });

  it('gives the letters of the label 1 px of room above and below in the box that clips them', () => {
    render(JobStatus, { job: job('pending') });
    expect(screen.getByText('Pending')).toHaveClass('truncate', '-my-px', 'py-px');
  });

  it('adds a "disconnected" hint only for an orphaned job', () => {
    render(JobStatus, { job: job('orphaned') });
    expect(screen.getByText('runner disconnected mid-run')).toBeInTheDocument();
  });

  it('shows no extra hint for a running, completed or failed job', () => {
    for (const status of ['running', 'completed', 'failed'] as const) {
      const { unmount } = render(JobStatus, { job: job(status) });

      expect(screen.queryByText('queued: waiting for a runner')).not.toBeInTheDocument();
      expect(screen.queryByText('runner disconnected mid-run')).not.toBeInTheDocument();

      unmount();
    }
  });

  it('says why the server cancelled a job, and nothing for a job that a person cancelled', () => {
    const { unmount } = render(JobStatus, {
      job: job('cancelled', { cancelReason: 'QUEUE_FULL' }),
    });
    expect(screen.getByText('The queue of the pipeline was full')).toBeInTheDocument();
    unmount();

    render(JobStatus, { job: job('cancelled') });
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.queryByText('The queue of the pipeline was full')).not.toBeInTheDocument();
  });

  it('shows a status newer than this build as unknown, without the pending hint', () => {
    // A status this build does not know is not "queued".
    render(JobStatus, { job: job('unknown') });

    expect(screen.getByText('Unknown')).toBeInTheDocument();
    expect(screen.queryByText('queued: waiting for a runner')).not.toBeInTheDocument();
  });

  it('shows a job from a fork that waits, and who it waits for', () => {
    render(JobStatus, { job: job('awaiting_approval') });

    expect(screen.getByText('Waiting for approval')).toBeInTheDocument();
    expect(screen.getByText('waiting for a project editor')).toBeInTheDocument();
  });

  it('says that no runner can get the code of a job that waits for one', () => {
    render(JobStatus, { job: job('pending', { waitingReason: 'NO_AGENT_WITH_CHECKOUT' }) });

    expect(
      screen.getByText('no runner with Git and checkout support is online'),
    ).toBeInTheDocument();
    expect(screen.queryByText('queued: waiting for a runner')).not.toBeInTheDocument();
  });

  it('names the labels of a job that no online runner has', () => {
    render(JobStatus, {
      job: job('pending', {
        waitingReason: 'NO_AGENT_WITH_LABELS',
        runnerLabels: ['deploy', 'linux'],
      }),
    });

    expect(
      screen.getByText('Waiting for a runner with the labels deploy, linux'),
    ).toBeInTheDocument();
    expect(screen.queryByText('queued: waiting for a runner')).not.toBeInTheDocument();
  });

  it('says "label" for a single label', () => {
    render(JobStatus, {
      job: job('pending', { waitingReason: 'NO_AGENT_WITH_LABELS', runnerLabels: ['gpu'] }),
    });

    expect(screen.getByText('Waiting for a runner with the label gpu')).toBeInTheDocument();
  });

  it('shows a job that failed on its pipeline file as an invalid pipeline file', () => {
    const fileError = {
      path: '.scylla/pipelines/build.toml',
      line: 14,
      column: 12,
      field: 'nodes[2].needs[0]',
      message: '"tset" is not a node',
      warning: false,
    };
    render(JobStatus, { job: job('failed', { fileErrors: [fileError] }) });

    expect(screen.getByText('Invalid pipeline file')).toBeInTheDocument();
    expect(screen.queryByText('Failed')).not.toBeInTheDocument();
  });
});
