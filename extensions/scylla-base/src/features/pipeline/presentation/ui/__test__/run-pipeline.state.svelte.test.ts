import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { flushSync } from 'svelte';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { createRunPipeline } from '../run-pipeline.state.svelte.ts';

const toast = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('svelte-sonner', () => ({ toast }));

let teardown: Array<() => void> = [];
let runRepository: ReturnType<typeof vi.fn>;

const grant = (...permissions: Permission[]) =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        { scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'restricted', permissions } },
      ],
    },
  });

const setUp = (runners: { connected: boolean; host?: { containerRuntime: string } }[]) => {
  runRepository = vi.fn().mockResolvedValue({ needsContainer: false });
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({
      pipeline: { pipelineRepository: { run: runRepository } },
      apps: {
        appsRepository: {
          listApps: vi.fn().mockResolvedValue(runners),
        },
      },
    }),
  ];
};

const runIn = async (run: (runner: ReturnType<typeof createRunPipeline>) => Promise<void>) => {
  let runner!: ReturnType<typeof createRunPipeline>;
  const cleanup = $effect.root(() => {
    runner = createRunPipeline();
  });
  flushSync();
  await run(runner);
  cleanup();
};

beforeEach(() => {
  vi.clearAllMocks();
  contextStore.setState({ workspace: { id: 'org-1', name: 'Acme', slug: null } });
});

afterEach(() => teardown.forEach(restore => restore()));

describe('createRunPipeline', () => {
  it('runs the pipeline and tells the user to check the runners when it cannot list them', async () => {
    grant();
    setUp([]);

    await runIn(async runner => {
      await runner.run('pipeline-1');
    });

    expect(runRepository).toHaveBeenCalledWith('pipeline-1', undefined);
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('runs the pipeline at the ref that the user chose', async () => {
    grant();
    setUp([]);

    await runIn(async runner => {
      await runner.run('pipeline-1', { kind: 'tag', name: 'v1.2.0' });
    });

    expect(runRepository).toHaveBeenCalledWith('pipeline-1', { kind: 'tag', name: 'v1.2.0' });
  });

  it('marks the pipeline as running while the run is in flight', async () => {
    grant();
    setUp([]);

    await runIn(async runner => {
      const pending = runner.run('pipeline-1');
      expect(runner.isRunning('pipeline-1')).toBe(true);
      await pending;
      expect(runner.isRunning('pipeline-1')).toBe(false);
    });
  });

  it('keeps quiet about a failed run: the global handler reports it', async () => {
    grant();
    setUp([]);
    runRepository.mockRejectedValue(new ScyllaError('down'));

    await runIn(async runner => {
      await runner.run('pipeline-1');
      expect(runner.isRunning('pipeline-1')).toBe(false);
    });

    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.warning).not.toHaveBeenCalled();
  });
});

describe('createRunPipeline with the runner list', () => {
  it('warns that the job waits when no runner is connected', async () => {
    // The app list reads with list_apps, which both permissions stand for.
    grant(Permission.LIST_RUNNERS, Permission.LIST_APPS_BY_WORKSPACE);
    setUp([{ connected: false }]);

    await runIn(async runner => {
      await new Promise(resolve => setTimeout(resolve, 0));
      await runner.run('pipeline-1');
    });

    expect(toast.warning).toHaveBeenCalledTimes(1);
  });

  it('confirms the run when a runner is connected', async () => {
    // The app list reads with list_apps, which both permissions stand for.
    grant(Permission.LIST_RUNNERS, Permission.LIST_APPS_BY_WORKSPACE);
    setUp([{ connected: true }]);

    await runIn(async runner => {
      await new Promise(resolve => setTimeout(resolve, 0));
      await runner.run('pipeline-1');
    });

    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(toast.warning).not.toHaveBeenCalled();
  });

  const runContainerJob = async (runners: Parameters<typeof setUp>[0]) => {
    grant(Permission.LIST_RUNNERS, Permission.LIST_APPS_BY_WORKSPACE);
    setUp(runners);
    runRepository.mockResolvedValue({ needsContainer: true });
    await runIn(async runner => {
      await new Promise(resolve => setTimeout(resolve, 0));
      await runner.run('pipeline-1');
    });
  };

  it('warns that a container job waits when no connected runner has a container runtime', async () => {
    await runContainerJob([
      { connected: true, host: { containerRuntime: '' } },
      { connected: false, host: { containerRuntime: 'docker' } },
    ]);

    expect(toast.warning).toHaveBeenCalledTimes(1);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('confirms a container job when a connected runner has a container runtime', async () => {
    await runContainerJob([{ connected: true, host: { containerRuntime: 'docker' } }]);

    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(toast.warning).not.toHaveBeenCalled();
  });
});
