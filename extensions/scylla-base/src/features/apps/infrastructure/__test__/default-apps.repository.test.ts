// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import type { IAppServiceClient } from '@base/generated/scylla/apps/v1/app_service.client.ts';
import type { IJobServiceClient } from '@base/generated/scylla/pipelines/v1/job_service.client.ts';
import type { IAccessServiceClient } from '@base/generated/scylla/access/v1/access_service.client.ts';
import type { IAgentServiceClient } from '@base/generated/scylla/agents/v1/agent_service.client.ts';
import type { ICapabilityServiceClient } from '@base/generated/scylla/capabilities/v1/capability_service.client.ts';
import { AgentCompatibility, type App, CiProvider, type Host } from '@base/generated/scylla/apps/v1/app.ts';
import { TokenExpiry, TokenPreset } from '@base/generated/scylla/auth/v1/api_token.ts';
import { JobStatus } from '@base/generated/scylla/pipelines/v1/job.ts';
import { JobView } from '@base/generated/scylla/pipelines/v1/job_service.ts';
import { unaryCall } from '@test/grpc.ts';
import { DefaultAppsRepository } from '../default-apps.repository.ts';
import { toDomain } from '../grpc-app.mapper.ts';

const TS = { seconds: 1735689600n, nanos: 0 };
const ISO = '2025-01-01T00:00:00.000Z';

const wireApp = (overrides: Partial<App> = {}): App => ({
  id: { value: 'app-1' },
  workspaceId: { value: 'ws-1' },
  name: 'builder',
  runner: true,
  connected: false,
  createdBy: { value: 'u-1' },
  createdAt: TS,
  runningJobs: 0,
  capacity: 0,
  compatibility: AgentCompatibility.UNSPECIFIED,
  missingFeatures: [],
  labels: [],
  automaticLabels: [],
  ...overrides,
});

const clients = () => {
  const apps = {
    listApps: vi.fn(({ page }: { page: { token: string } }) =>
      unaryCall(
        page.token === ''
          ? { apps: [wireApp()], page: { nextToken: 'n' } }
          : { apps: [wireApp({ id: { value: 'app-2' } })], page: { nextToken: '' } },
      ),
    ),
    getApp: vi.fn(() =>
      unaryCall({
        app: wireApp(),
        keys: [
          {
            id: { value: 'key-1' },
            label: 'ci-1',
            publicKey: new Uint8Array(),
            createdAt: TS,
            lastUsedAt: TS,
          },
        ],
      }),
    ),
    createApp: vi.fn(() =>
      unaryCall({ app: wireApp(), joinCode: 'JOIN-1', joinCodeExpiresAt: TS }),
    ),
    createJoinCode: vi.fn(() => unaryCall({ joinCode: 'JOIN-2', expiresAt: TS })),
    revokeAppKey: vi.fn(() => unaryCall({})),
    deleteApp: vi.fn(() => unaryCall({})),
    setAppIcon: vi.fn(() =>
      unaryCall({
        app: wireApp({
          icon: { kind: { oneofKind: 'glyph', glyph: { name: 'server', color: 'chart-3' } } },
        }),
      }),
    ),
    setAppLabels: vi.fn(({ labels }: { labels: string[] }) =>
      unaryCall({ app: wireApp({ labels }) }),
    ),
    setAppCapacity: vi.fn(({ capacity }: { capacity: number }) =>
      unaryCall({ app: wireApp({ capacity }) }),
    ),
    createAppToken: vi.fn(() =>
      unaryCall({
        token: {
          id: { value: 't-1' },
          name: 'ci',
          hint: 'scya_...abcd',
          createdAt: TS,
          expiresAt: TS,
        },
        secret: 'scya_secret',
      }),
    ),
    addCiIdentity: vi.fn(() =>
      unaryCall({
        identity: {
          id: { value: 'ci-1' },
          provider: CiProvider.GITLAB,
          issuer: 'https://gitlab.com',
          repository: 'group/project',
          gitRef: '',
          environment: 'prod',
          createdAt: TS,
        },
      }),
    ),
  } as unknown as IAppServiceClient;
  const jobs = {
    listWorkspaceJobs: vi.fn(() =>
      unaryCall({
        jobs: [
          {
            id: { value: 'old' },
            pipelineId: { value: 'p' },
            projectId: { value: 'pr' },
            status: JobStatus.COMPLETED,
            nodes: [],
            runs: [],
            error: '',
            createdAt: { seconds: 1n, nanos: 0 },
          },
          {
            id: { value: 'new' },
            pipelineId: { value: 'p' },
            projectId: { value: 'pr' },
            status: JobStatus.RUNNING,
            nodes: [],
            runs: [],
            error: '',
            createdAt: TS,
            startedAt: TS,
          },
        ],
      }),
    ),
  } as unknown as IJobServiceClient;
  const order: string[] = [];
  const access = {
    grant: vi.fn(() => {
      order.push('grant');
      return unaryCall({});
    }),
    revoke: vi.fn(() => {
      order.push('revoke');
      return unaryCall({});
    }),
  } as unknown as IAccessServiceClient;
  const runners = {
    getAgentStats: vi.fn(() =>
      unaryCall({
        stats: {
          agentId: { value: 'app-1' },
          outcomes: { completed: 3, failed: 1, cancelled: 0, orphaned: 0 },
          medianDuration: { seconds: 2n, nanos: 500_000_000 },
          days: [{ day: TS, outcomes: { completed: 3, failed: 1, cancelled: 0, orphaned: 0 } }],
        },
      }),
    ),
  } as unknown as IAgentServiceClient;
  const capabilities = {
    getCapabilities: vi.fn(() =>
      unaryCall({
        edition: 'community',
        capabilities: [],
        version: '0.7.0',
        agentImage: 'ghcr.io/scylla-ops/scylla-runner:0.7.0',
        agentProtocol: { min: 0, current: 2 },
      }),
    ),
  } as unknown as ICapabilityServiceClient;
  const repository = new DefaultAppsRepository(apps, jobs, access, runners, capabilities);
  return { apps, jobs, access, runners, repository, order };
};

describe('getServerInfo', () => {
  it('reads the edition, the version, the image and the runner protocols from the capabilities', async () => {
    const { repository } = clients();

    await expect(repository.getServerInfo()).resolves.toEqual({
      edition: 'community',
      version: '0.7.0',
      runnerImage: 'ghcr.io/scylla-ops/scylla-runner:0.7.0',
      runnerProtocol: { min: 0, current: 2 },
    });
  });
});

describe('grpcApp.toDomain', () => {
  it('has no host before the hello of the runner', () => {
    expect(toDomain(wireApp())).toEqual({
      id: 'app-1',
      workspaceId: 'ws-1',
      name: 'builder',
      runner: true,
      connected: false,
      lastSeenAt: '',
      host: null,
      lastSample: null,
      createdBy: 'u-1',
      createdAt: ISO,
      runningJobs: 0,
      capacity: 0,
      disabledAt: '',
      compatibility: 'unknown',
      missingFeatures: [],
      labels: [],
      automaticLabels: [],
    });
  });

  it('gives the protocol, the features and the compatibility of a runner', () => {
    const app = toDomain(
      wireApp({
        host: {
          version: '0.7.0-rc.1',
          os: 'linux',
          arch: 'x86_64',
          hostname: 'ci-1',
          cpuCount: 2,
          memoryBytes: 0n,
          capacity: 1,
          containerRuntime: '',
          features: [],
          protocol: 0,
          build: '',
          program: '',
          programVersion: '',
          suggestedLabels: [],
        },
        compatibility: AgentCompatibility.OUTDATED,
        missingFeatures: ['checkout'],
      }),
    );

    expect(app.host).toMatchObject({ protocol: 0, build: '', features: [] });
    expect(app.compatibility).toBe('outdated');
    expect(app.missingFeatures).toEqual(['checkout']);
  });

  it('gives the memory in megabytes, and no count for a zero', () => {
    const app = toDomain(
      wireApp({
        host: {
          version: '1.0.0',
          os: 'linux',
          arch: 'x86_64',
          hostname: 'ci-1',
          cpuCount: 0,
          memoryBytes: 2n * 1024n * 1024n * 1024n,
          capacity: 2,
          containerRuntime: 'docker',
          features: [],
          protocol: 2,
          build: '',
          program: '',
          programVersion: '',
          suggestedLabels: [],
        },
      }),
    );

    expect(app.host).toMatchObject({ cpuCount: null, totalMemoryMb: 2048, capacity: 2 });
  });

  it('keeps the jobs at once in use apart from the number of the machine', () => {
    const host: Host = {
      version: '1.0.0',
      os: 'linux',
      arch: 'x86_64',
      hostname: 'ci-1',
      cpuCount: 2,
      memoryBytes: 0n,
      capacity: 4,
      containerRuntime: '',
      features: [],
      protocol: 2,
      build: '',
      program: '',
      programVersion: '',
      suggestedLabels: [],
    };

    const app = toDomain(wireApp({ capacity: 2, host }));
    expect(app.capacity).toBe(2);
    expect(app.host?.capacity).toBe(4);
    // A server before `App.capacity` gives 0: the number of the machine is the one in use.
    expect(toDomain(wireApp({ capacity: 0, host })).capacity).toBe(4);
  });

  it('gives the program, its version and the suggested labels of a runner', () => {
    const app = toDomain(
      wireApp({
        host: {
          version: '0.7.7',
          os: 'linux',
          arch: 'x86_64',
          hostname: 'ci-1',
          cpuCount: 2,
          memoryBytes: 0n,
          capacity: 1,
          containerRuntime: '',
          features: [],
          protocol: 2,
          build: '',
          program: 'acme-runner',
          programVersion: '1.2.0',
          suggestedLabels: ['gpu', 'acme'],
        },
      }),
    );

    expect(app.host).toMatchObject({
      program: 'acme-runner',
      programVersion: '1.2.0',
      suggestedLabels: ['gpu', 'acme'],
    });
  });
});

describe('grpcApp.toDomain labels', () => {
  it('keeps the labels of an admin apart from the labels of the machine', () => {
    const app = toDomain(wireApp({ labels: ['deploy'], automaticLabels: ['linux', 'x64'] }));

    expect(app.labels).toEqual(['deploy']);
    expect(app.automaticLabels).toEqual(['linux', 'x64']);
  });
});

describe('DefaultAppsRepository', () => {
  it('sends the icon of an app, and gives the app back with it', async () => {
    const { apps, repository } = clients();

    const app = await repository.setIcon('app-1', { kind: 'glyph', name: 'server', color: 'chart-3' });
    await repository.setIcon('app-1', { kind: 'default' });

    expect(apps.setAppIcon).toHaveBeenNthCalledWith(1, {
      appId: { value: 'app-1' },
      icon: { kind: { oneofKind: 'glyph', glyph: { name: 'server', color: 'chart-3' } } },
    });
    expect(apps.setAppIcon).toHaveBeenNthCalledWith(2, {
      appId: { value: 'app-1' },
      icon: { kind: { oneofKind: undefined } },
    });
    expect(app.icon).toEqual({ kind: 'glyph', name: 'server', color: 'chart-3' });
  });

  it('replaces the labels of an app, and gives the app back', async () => {
    const { apps, repository } = clients();

    const app = await repository.setLabels('app-1', ['deploy', 'gpu']);

    expect(apps.setAppLabels).toHaveBeenCalledWith({
      appId: { value: 'app-1' },
      labels: ['deploy', 'gpu'],
    });
    expect(app.labels).toEqual(['deploy', 'gpu']);
  });

  it('changes the jobs at once of a runner, and gives the app back', async () => {
    const { apps, repository } = clients();

    const app = await repository.setCapacity('app-1', 3);

    expect(apps.setAppCapacity).toHaveBeenCalledWith({ appId: { value: 'app-1' }, capacity: 3 });
    expect(app.capacity).toBe(3);
  });

  it('reads every page, with the filter on the runners', async () => {
    const { apps, repository } = clients();

    const list = await repository.listApps('ws-1', true);

    expect(list.map(app => app.id)).toEqual(['app-1', 'app-2']);
    expect(apps.listApps).toHaveBeenCalledWith(expect.objectContaining({ runner: true }));
  });

  it('sends no filter for every app', async () => {
    const { apps, repository } = clients();

    await repository.listApps('ws-1');

    expect(apps.listApps).toHaveBeenCalledWith(expect.not.objectContaining({ runner: true }));
  });

  it('gives the first join code of a new runner, and the runner role', async () => {
    const { access, repository } = clients();

    await expect(repository.createApp('ws-1', 'builder', true)).resolves.toMatchObject({
      app: { id: 'app-1' },
      joinCode: { code: 'JOIN-1', expiresAt: ISO },
    });
    expect(access.grant).toHaveBeenCalledWith({
      object: { kind: 'workspace', id: { value: 'ws-1' } },
      role: 'runner',
      actorId: { value: 'app-1' },
    });
  });

  it('gives no role to an app that runs no job', async () => {
    const { access, repository } = clients();

    await repository.createApp('ws-1', 'ci', false);

    expect(access.grant).not.toHaveBeenCalled();
  });

  it('gives the keys of an app with the app', async () => {
    const { repository } = clients();

    const details = await repository.getApp('app-1');

    expect(details.keys).toEqual([
      { id: 'key-1', label: 'ci-1', createdAt: ISO, revokedAt: '', lastUsedAt: ISO },
    ]);
  });

  it('reads the jobs of the runner, newest first', async () => {
    const { jobs, repository } = clients();

    const list = await repository.listJobs('ws-1', 'app-1', 50);

    expect(jobs.listWorkspaceJobs).toHaveBeenCalledWith({
      workspaceId: { value: 'ws-1' },
      agentId: { value: 'app-1' },
      projectIds: [],
      pipelineIds: [],
      page: { size: 50, token: '' },
      view: 0,
    });
    expect(list.map(job => job.id)).toEqual(['new', 'old']);
    expect(list[0].status).toBe('running');
  });

  it('reads a page of the jobs of the runner that match a filter, page after page up to the limit', async () => {
    const { jobs, repository } = clients();
    const wireJob = (id: string) => ({
      id: { value: id },
      pipelineId: { value: 'p' },
      projectId: { value: 'pr' },
      status: JobStatus.FAILED,
      nodes: [],
      runs: [],
      error: '',
      createdAt: TS,
    });
    const pages = (({ page }: { page: { token: string } }) =>
      unaryCall(
        page.token === ''
          ? { jobs: [wireJob('a'), wireJob('b')], page: { nextToken: 'n1' } }
          : { jobs: [wireJob('c')], page: { nextToken: 'n2' } },
      )) as unknown as typeof jobs.listWorkspaceJobs;
    vi.mocked(jobs.listWorkspaceJobs).mockImplementation(pages);

    const page = await repository.listJobPage('ws-1', 'app-1', {
      limit: 3,
      statuses: ['failed', 'orphaned', 'awaiting_approval'],
      text: '  main ',
    });

    expect(page).toMatchObject({ more: true });
    expect(page.jobs.map(job => job.id)).toEqual(['a', 'b', 'c']);
    expect(jobs.listWorkspaceJobs).toHaveBeenCalledTimes(2);
    expect(jobs.listWorkspaceJobs).toHaveBeenNthCalledWith(1, {
      workspaceId: { value: 'ws-1' },
      agentId: { value: 'app-1' },
      projectIds: [],
      pipelineIds: [],
      page: { size: 3, token: '' },
      filter: {
        branch: '',
        event: 0,
        authorLogin: '',
        pullRequest: 0,
        statuses: [JobStatus.FAILED, JobStatus.ORPHANED, JobStatus.AWAITING_APPROVAL],
        origins: [],
        query: 'main',
      },
      view: JobView.SUMMARY,
    });
    expect(jobs.listWorkspaceJobs).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: { size: 1, token: 'n1' } }),
    );
  });

  it('tells that the runner has no more jobs when the server gives no next page', async () => {
    const { repository } = clients();

    const page = await repository.listJobPage('ws-1', 'app-1', { limit: 10 });

    expect(page.more).toBe(false);
    expect(page.jobs.map(job => job.status)).toEqual(['completed', 'running']);
  });

  it('revokes one key of an app', async () => {
    const { apps, repository } = clients();

    await repository.revokeKey('app-1', 'key-1');

    expect(apps.revokeAppKey).toHaveBeenCalledWith({
      appId: { value: 'app-1' },
      keyId: { value: 'key-1' },
    });
  });
});

describe('DefaultAppsRepository, the stats and the credentials', () => {
  it('reads the stats of the server, with the durations in milliseconds', async () => {
    const { repository } = clients();

    const stats = await repository.getRunnerStats('app-1');

    expect(stats.medianMs).toBe(2500);
    expect(stats.p95Ms).toBeNull();
    expect(stats.days).toEqual([
      { day: ISO, outcomes: { completed: 3, failed: 1, cancelled: 0, orphaned: 0 } },
    ]);
  });

  it('asks for no period by default, and for the start of each UTC day of a period', async () => {
    const { runners, repository } = clients();

    await repository.getRunnerStats('app-1');
    await repository.getRunnerStats('app-1', { from: '2026-10-11', to: '2026-11-09' });

    expect(runners.getAgentStats).toHaveBeenNthCalledWith(1, {
      agentId: { value: 'app-1' },
      from: undefined,
      to: undefined,
    });
    expect(runners.getAgentStats).toHaveBeenNthCalledWith(2, {
      agentId: { value: 'app-1' },
      from: { seconds: BigInt(Date.UTC(2026, 9, 11) / 1000), nanos: 0 },
      to: { seconds: BigInt(Date.UTC(2026, 10, 9) / 1000), nanos: 0 },
    });
  });

  it('gives a runner of some projects the runner role on each project', async () => {
    const { access, repository } = clients();

    await repository.createApp('ws-1', 'builder', true, ['p-1', 'p-2']);

    expect(access.grant).toHaveBeenCalledTimes(2);
    expect(access.grant).toHaveBeenCalledWith({
      object: { kind: 'project', id: { value: 'p-2' } },
      role: 'runner',
      actorId: { value: 'app-1' },
    });
  });

  it('keeps the new runner and says so when its role cannot be given', async () => {
    const { access, repository } = clients();
    vi.mocked(access.grant).mockImplementationOnce(() => {
      throw new Error('PERMISSION_DENIED');
    });

    const created = await repository.createApp('ws-1', 'builder', true);

    expect(created.app.id).toBe('app-1');
    expect(created.accessGranted).toBe(false);
  });

  it('changes the runner roles of a runner in the given order', async () => {
    const { access, repository, order } = clients();

    await repository.changeRunner('ws-1', 'app-1', [
      { kind: 'grant', projectId: 'p-1' },
      { kind: 'revoke', projectId: null },
    ]);

    expect(order).toEqual(['grant', 'revoke']);
    expect(access.grant).toHaveBeenCalledWith({
      object: { kind: 'project', id: { value: 'p-1' } },
      role: 'runner',
      actorId: { value: 'app-1' },
    });
    expect(access.revoke).toHaveBeenCalledWith({
      object: { kind: 'workspace', id: { value: 'ws-1' } },
      role: 'runner',
      actorId: { value: 'app-1' },
    });
  });

  it('sends the expiry and the limits of a token, and gives its secret one time', async () => {
    const { apps, repository } = clients();

    const created = await repository.createToken('app-1', {
      name: 'ci',
      expiry: 30,
      limits: { preset: 'deploy', actions: ['ignored'], projectIds: ['p-1'] },
    });

    expect(created.secret).toBe('scya_secret');
    expect(created.token).toMatchObject({ id: 't-1', hint: 'scya_...abcd', revokedAt: '' });
    expect(created.token.limits.preset).toBe('read_only');
    expect(apps.createAppToken).toHaveBeenCalledWith({
      appId: { value: 'app-1' },
      name: 'ci',
      expiry: TokenExpiry.DAYS_30,
      limits: { preset: TokenPreset.DEPLOY, actions: [], projectIds: [{ value: 'p-1' }] },
    });
  });

  it('reads the provider of a CI identity', async () => {
    const { repository } = clients();

    const identity = await repository.addCiIdentity('app-1', {
      provider: 'gitlab',
      issuer: '',
      repository: 'group/project',
      gitRef: '',
      environment: 'prod',
      limits: { preset: 'read_only', actions: [], projectIds: [] },
    });

    expect(identity).toMatchObject({ provider: 'gitlab', environment: 'prod', lastUsedAt: '' });
  });
});
