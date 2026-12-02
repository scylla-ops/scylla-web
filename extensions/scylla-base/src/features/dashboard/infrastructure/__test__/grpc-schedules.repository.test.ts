// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { ITriggerServiceClient } from '@base/generated/scylla/pipelines/v1/trigger_service.client.ts';
import { FireStatus } from '@base/generated/scylla/pipelines/v1/trigger.ts';
import { JobStatus } from '@base/generated/scylla/pipelines/v1/job.ts';
import { unaryCall } from '@test/grpc.ts';
import { GrpcSchedulesRepository } from '../grpc-schedules.repository.ts';

const STILL_WAITS = 'A run of this trigger still waits for an agent';

const fire = (status: FireStatus, error = '', jobId = '') => ({
  id: { value: `fire-${status}` },
  triggerId: { value: 'trigger-1' },
  triggerName: 'Nightly',
  pipelineId: { value: 'pipeline-1' },
  projectId: { value: 'project-1' },
  firedAt: { seconds: 1_763_600_400n, nanos: 0 },
  status,
  error,
  jobId: jobId ? { value: jobId } : undefined,
  jobStatus: jobId ? JobStatus.PENDING : JobStatus.UNSPECIFIED,
});

describe('GrpcSchedulesRepository', () => {
  it('reads a fire that a waiting run skipped as skipped, with its reason, and its trigger too', async () => {
    const listWorkspaceTriggers = vi.fn(() =>
      unaryCall({
        triggers: [
          {
            trigger: {
              id: { value: 'trigger-1' },
              name: 'Nightly',
              pipelineId: { value: 'pipeline-1' },
              projectId: { value: 'project-1' },
            },
            pipelineName: 'build-api',
            projectName: 'backend',
            upcomingFires: [],
            lastFire: fire(FireStatus.SKIPPED, STILL_WAITS),
            failedFires: 0,
            missedTimes: 0,
          },
        ],
      }),
    );
    const listTriggerFires = vi.fn(() =>
      unaryCall({ fires: [fire(FireStatus.SKIPPED, STILL_WAITS), fire(FireStatus.OK, '', 'job-1')] }),
    );
    const repository = new GrpcSchedulesRepository({
      listWorkspaceTriggers,
      listTriggerFires,
    } as unknown as ITriggerServiceClient);

    const schedules = await repository.list({
      workspaceId: 'workspace-1',
      projectIds: [],
      from: new Date('2025-11-19T00:00:00Z'),
    });

    expect(schedules.triggers[0]?.lastState).toBe('skipped');
    expect(schedules.fires.map(({ state, error, jobId }) => ({ state, error, jobId }))).toEqual([
      { state: 'skipped', error: STILL_WAITS, jobId: '' },
      { state: 'ok', error: '', jobId: 'job-1' },
    ]);
  });
});
