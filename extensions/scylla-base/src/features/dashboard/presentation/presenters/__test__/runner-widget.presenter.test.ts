import { describe, it, expect } from 'vitest';
import type { AppEntity, AppJob } from '@base/features/apps';
import type { PipelineSummary } from '@base/features/pipeline';
import { runnerLoad, runnerSlots, loadBars, loadFill, recentRuns } from '../runner-widget.presenter.ts';
import { DATA, targetOptions } from '../widget-catalog.presenter.ts';

const MB = 1024 * 1024;

const runner = (overrides: Partial<AppEntity> = {}): AppEntity =>
  ({
    id: 'runner-1',
    name: 'runner-eu-1',
    connected: true,
    runningJobs: 1,
    disabledAt: '',
    lastSeenAt: '2026-11-20T09:00:00Z',
    capacity: 3,
    host: { capacity: 5, totalMemoryMb: 1000 },
    lastSample: { at: '2026-11-20T09:00:00Z', cpuPercent: 71.6, memoryUsedBytes: 480 * MB },
    ...overrides,
  }) as AppEntity;

describe('the widget of one runner', () => {
  it('gives a slot for each job of the number in use, not of the machine, and one offline slot when not connected', () => {
    expect(runnerSlots(runner())).toEqual(['busy', 'free', 'free']);
    expect(runnerSlots(runner({ connected: false }))).toEqual(['offline']);
  });

  it('gives the last load in percent, and none when not connected', () => {
    expect(runnerLoad(runner())).toEqual({ cpu: 72, ram: 48 });
    expect(runnerLoad(runner({ connected: false }))).toEqual({ cpu: null, ram: null });
  });

  it('gives no bar for an hour with no sample', () => {
    expect(
      loadBars(
        [
          { start: 'a', samples: 4, cpuPercent: 12.4, memoryBytes: 250 * MB },
          { start: 'b', samples: 0, cpuPercent: 0, memoryBytes: 0 },
        ],
        1000,
      ),
    ).toEqual([
      { start: 'a', cpu: 12, ram: 25 },
      { start: 'b', cpu: null, ram: null },
    ]);
  });

  it('fills a load bar against 100 %, and keeps an hour with no sample apart from a real 0 %', () => {
    expect(loadFill(null)).toBeNull();
    expect(loadFill(0)).toBe(0);
    expect(loadFill(0.4)).toBe(2);
    expect(loadFill(37)).toBe(37);
    expect(loadFill(140)).toBe(100);
  });

  it('shows the last ended jobs, oldest first', () => {
    const jobs = [
      { id: '3', pipelineId: 'p', projectId: 'project', status: 'running', createdAt: '' },
      { id: '2', pipelineId: 'p', projectId: 'project', status: 'failed', createdAt: '', finishedAt: 'x' },
      { id: '1', pipelineId: 'p', projectId: 'project', status: 'completed', createdAt: '', finishedAt: 'x' },
    ] as AppJob[];
    expect(recentRuns(jobs, 20, new Map()).map(run => run.tone)).toEqual(['passed', 'failed']);
  });

  it('opens each recent job in its pipeline and its project', () => {
    const jobs = [
      { id: 'job-0000abcdef12', pipelineId: 'p-1', projectId: 'project-1', status: 'failed', createdAt: '', finishedAt: 'x' },
      { id: 'job-00001234abcd', pipelineId: 'p-gone', projectId: 'project-2', status: 'completed', createdAt: '', finishedAt: 'x' },
    ] as AppJob[];
    const pipelines = new Map([['p-1', { id: 'p-1', name: 'deploy-web', projectName: 'frontend' } as PipelineSummary]]);

    expect(recentRuns(jobs, 20, pipelines)).toMatchObject([
      { jobId: 'job-00001234abcd', pipelineId: 'p-gone', projectId: 'project-2', projectName: '' },
      {
        jobId: 'job-0000abcdef12',
        shortId: 'abcdef12',
        pipelineId: 'p-1',
        pipelineName: 'deploy-web',
        projectId: 'project-1',
        projectName: 'frontend',
        run: { id: 'job-0000abcdef12', status: 'failed' },
      },
    ]);
  });
});

describe('the target of a dedicated widget', () => {
  it('lists the enabled runners or the pipelines, by name', () => {
    const runners = [runner({ id: 'b', name: 'zeta' }), runner({ id: 'a', name: 'alpha' }), runner({ id: 'c', name: 'off', disabledAt: 'x' })];
    const pipelines = [{ id: 'p', name: 'lint', projectName: 'web' }] as PipelineSummary[];
    expect(targetOptions('runner', runners, pipelines).map(option => option.id)).toEqual(['a', 'b']);
    expect(targetOptions('pipeline', runners, pipelines)).toEqual([{ id: 'p', label: 'lint', detail: 'web' }]);
  });

  it('asks a target for the runner and the pipeline widgets only', () => {
    expect(DATA.agent.target).toBe('runner');
    expect(DATA.pipeline.target).toBe('pipeline');
    expect(DATA['runs-by-hour'].target).toBeUndefined();
  });
});
