import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { flushSync } from 'svelte';
import { endTransitions, render, withQueryClient, withRegistry } from '@test/render.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { CustomIcon } from '@shared/domain/structs/custom-icon.struct.ts';
import type { JobEntity, JobLog } from '@base/features/jobs/domain/entities/job.entity.ts';
import type { JobsRepository } from '@base/features/jobs/domain/repository/jobs.repository.ts';
import JobDetailsPage from './JobDetails.page.svelte';

/** The viewer (CodeMirror) reduced to what this page decides: which node, live, full screen. */
vi.mock('../jobs-log/JobLogViewer/JobLogViewer.svelte', async () => ({
  default: (await import('./JobLogViewer.stub.svelte')).default,
}));

/** jsdom lays nothing out: an observer a test can report a width through. */
class ResizeObserverMock {
  static instances: ResizeObserverMock[] = [];
  callback: (entries: Array<{ contentRect: { width: number; height: number } }>) => void;
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();

  constructor(
    callback: (entries: Array<{ contentRect: { width: number; height: number } }>) => void,
  ) {
    this.callback = callback;
    ResizeObserverMock.instances.push(this);
  }
}

const giveThePageWidth = (width: number) => {
  ResizeObserverMock.instances.forEach(observer =>
    observer.callback([{ contentRect: { width, height: 800 } }]),
  );
  flushSync();
};

const PATHNAME = '/acme/projects/p1/pipelines/pipeline-1/jobs/job-1';

const job = (overrides: Partial<JobEntity> = {}): JobEntity => ({
  id: 'job-1',
  pipelineId: 'pipeline-1',
  status: 'completed',
  nodes: [],
  nodeExecutions: [
    { id: 'build', state: 'completed', attempts: 1, maxAttempts: 1, ports: [] },
    { id: 'test', state: 'failed', attempts: 3, maxAttempts: 3, ports: [] },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:01:00.000Z',
  startedAt: '2026-01-01T00:00:00.000Z',
  finishedAt: '2026-01-01T00:00:45.000Z',
  ...overrides,
});

const logLine = (line: string, nodeId: string): JobLog => ({
  id: line,
  jobId: 'job-1',
  nodeId,
  stream: 'stdout',
  line,
  timestamp: '2026-01-01T00:00:00.000Z',
});

/** The runner of the job, as the apps give it, with the icon that an admin chose. */
const runnerDetails = (icon?: CustomIcon) => ({
  app: { id: 'runner-1', name: 'pc-windows', runner: true, labels: [], icon },
  keys: [],
});
/** The avatar of the runner in a part of the page. */
const runnerAvatar = (scope: HTMLElement) => scope.querySelector('[data-kind="runner"]');

/** The node of the log that the page shows. */
const shownNode = () => screen.queryByTestId('job-log-node')?.textContent?.trim();
const nodeList = () => screen.getByRole('navigation', { name: 'Node executions' });
const nodeRow = (name: RegExp) => within(nodeList()).getByRole('button', { name });
const lastUrl = () => navigator.navigate.mock.calls.at(-1)?.[0];
/** The facts of a group of the details: each label with its value. */
const factsOf = (group: HTMLElement) =>
  within(group)
    .getAllByRole('term')
    .map(term => [term.textContent?.trim(), term.nextElementSibling?.textContent?.trim()]);

let cache: ReturnType<typeof withQueryClient>;
let restoreRegistry: (() => void) | null = null;
let navigator: ReturnType<typeof installTestNavigator>;
let rerun: ReturnType<typeof vi.fn>;
let tailLogs: ReturnType<typeof vi.fn>;

const grantAll = () =>
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });

const renderPage = async (
  result: unknown,
  search = '',
  logs: JobLog[] = [],
  runner?: ReturnType<typeof runnerDetails>,
) => {
  rerun = vi.fn().mockResolvedValue('job-2');
  tailLogs = vi.fn(() => ({
    // eslint-disable-next-line @typescript-eslint/require-await
    logs: (async function* () {
      for (const log of logs) yield log;
    })(),
    cancel: vi.fn(),
  }));
  restoreRegistry = withRegistry({
    jobs: {
      jobsRepository: {
        getById: vi.fn().mockResolvedValue(result),
        rerun,
        tailLogs,
      } as unknown as JobsRepository,
    },
    ...(runner && { apps: { appsRepository: { getApp: vi.fn().mockResolvedValue(runner) } } }),
  });
  navigator = installTestNavigator({ pathname: PATHNAME, search });

  const rendered = render(JobDetailsPage, { jobId: 'job-1' });
  await screen.findByRole('heading', { name: 'Job' });
  return rendered;
};

beforeEach(() => {
  ResizeObserverMock.instances = [];
  vi.stubGlobal('ResizeObserver', ResizeObserverMock);
  localStorage.clear();
  cache = withQueryClient();
  grantAll();
});

afterEach(() => {
  cache.restore();
  restoreRegistry?.();
  restoreRegistry = null;
  navigator?.restore();
  localStorage.clear();
  permissionsStore.setState({ permissions: null });
  // `test/setup.ts` owns the stub of `ResizeObserver`: give it back.
  vi.unstubAllGlobals();
});

/** Renders the page with a job that never comes, in a box of the given width. */
const renderLoading = (width?: number) => {
  const callbacks: Array<(entries: Array<{ contentRect: { width: number } }>) => void> = [];
  if (width !== undefined) {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: (typeof callbacks)[number]) {
          callbacks.push(callback);
        }
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );
  }
  restoreRegistry = withRegistry({
    jobs: {
      jobsRepository: {
        getById: vi.fn().mockReturnValue(new Promise(() => {})),
      } as unknown as JobsRepository,
    },
  });
  navigator = installTestNavigator({ pathname: PATHNAME });
  render(JobDetailsPage, { jobId: 'job-1' });
  if (width !== undefined) {
    for (const notify of callbacks) notify([{ contentRect: { width } }]);
    flushSync();
  }
  return screen.getByRole('status', { name: 'Loading…' });
};

describe('JobDetailsPage', () => {
  it('shapes the loading state as the page: the nodes, then the log, under the header', () => {
    const skeleton = renderLoading();
    // The guided tour goes on when this anchor comes: with the job only.
    expect(document.querySelector('[data-tour="job-details"]')).toBeNull();

    expect(screen.getAllByRole('status')).toHaveLength(1);
    // The title is there; the id, the status, the button and the facts load.
    const header = screen.getByRole('heading', { level: 1, name: 'Job' }).closest('header')!;
    expect(header.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(4);
    // Six nodes beside the log.
    const workspace = skeleton.querySelector('[data-part="job-skeleton-workspace"]');
    expect(workspace?.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(7);
  });

  it('puts a select of the nodes above the log in a narrow box, as the real page', () => {
    const skeleton = renderLoading(422);

    const workspace = skeleton.querySelector('[data-part="job-skeleton-workspace"]');
    expect(workspace?.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(2);
  });

  it('fades the page in one time when the job comes: its parts have no motion of their own', async () => {
    const { container } = await renderPage(job());

    await waitFor(() => {
      const animated = vi.mocked(Element.prototype.animate).mock.contexts as Element[];
      const inPage = animated.filter(element => container.contains(element));
      expect(inPage).toHaveLength(1);
      // The header stays still: only the parts under it fade in.
      expect(inPage[0].previousElementSibling?.querySelector('h1')).toHaveTextContent('Job');
    });
  });

  it('shows the job status and id', async () => {
    await renderPage(job());

    expect(screen.getByText('Success')).toBeInTheDocument();
    expect(screen.getByText('job-1')).toBeInTheDocument();
  });

  it('shows the facts of the job on one line, and its details on demand', async () => {
    // Less motion: the details close at once, with no fold to wait for.
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    await renderPage(job({ runnerId: 'runner-1' }));

    const facts = screen.getByRole('list', { name: 'Facts of the job' });
    expect(within(facts).getByText('Duration')).toHaveClass('sr-only');
    expect(within(facts).getByRole('link', { name: 'runner-1' })).toBeInTheDocument();

    const details = screen.getByRole('button', { name: 'Details' });
    expect(details).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('heading', { name: 'Run' })).not.toBeInTheDocument();

    await userEvent.click(details);

    expect(details).toHaveAttribute('aria-expanded', 'true');
    const panel = document.getElementById(details.getAttribute('aria-controls') ?? '');
    expect(panel).toContainElement(screen.getByRole('heading', { name: 'Run' }));
    const run = within(panel!).getByRole('region', { name: 'Run' });
    expect(factsOf(run)).toEqual([
      ['Status', 'Success'],
      ['Duration', expect.any(String)],
      ['Created', expect.stringContaining('2026')],
      ['Started', expect.not.stringContaining('2026')],
      ['Finished', expect.not.stringContaining('2026')],
      ['Runner', 'runner-1'],
    ]);

    await userEvent.click(details);

    expect(details).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('region', { name: 'Run' })).not.toBeInTheDocument();
  });

  it('shows in its details only the facts that a waiting job already has', async () => {
    await renderPage(job({ status: 'pending', startedAt: undefined, finishedAt: undefined }));

    await userEvent.click(screen.getByRole('button', { name: 'Details' }));

    expect(factsOf(screen.getByRole('region', { name: 'Run' })).map(([label]) => label)).toEqual([
      'Status',
      'Created',
    ]);
  });

  it('says that the log is live only while the job runs', async () => {
    await renderPage(job({ status: 'running', finishedAt: undefined }));
    expect(screen.getByTestId('job-log-viewer')).toHaveAttribute('data-live', 'true');
  });

  it('does not call the log of a finished job live', async () => {
    await renderPage(job());
    expect(screen.getByTestId('job-log-viewer')).toHaveAttribute('data-live', 'false');
  });

  it('says why the job failed, above the log', async () => {
    await renderPage(job({ status: 'failed', error: 'the node test failed: exit code 2' }));

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('The job failed');
    expect(alert).toHaveTextContent('the node test failed: exit code 2');
    expect(
      alert.compareDocumentPosition(screen.getByTestId('job-log-viewer')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('shows no reason for a job that did not fail', async () => {
    await renderPage(job());

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('tells a job that a full queue dropped with a neutral note, not as a failure', async () => {
    await renderPage(
      job({
        status: 'cancelled',
        startedAt: undefined,
        cancelReason: 'QUEUE_FULL',
        error: 'Dropped: the queue of the pipeline is full',
      }),
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('The queue of the pipeline was full')).toBeInTheDocument();
    const note = screen
      .getByText('Scylla cancelled this job before a runner took it')
      .closest('[role="status"]');
    expect(note).toHaveTextContent('Scylla deletes this job 24 hours after its end.');
    expect(
      screen.queryByText('Dropped: the queue of the pipeline is full'),
    ).not.toBeInTheDocument();
  });

  it('says why a node did not run in place of its log', async () => {
    await renderPage(
      job({
        status: 'failed',
        nodeExecutions: [
          { id: 'deploy', state: 'skipped', attempts: 0, maxAttempts: 1, ports: [] },
        ],
      }),
      '?node=deploy',
    );

    expect(
      within(screen.getByTestId('job-log-viewer')).getByText(
        'It did not run, because another node of the job failed first',
      ),
    ).toBeInTheDocument();
  });

  it('links to the runner of the job, by its id until its name arrives', async () => {
    await renderPage(job({ runnerId: 'runner-1' }));

    expect(screen.getByRole('link', { name: 'runner-1' })).toHaveAttribute(
      'href',
      expect.stringContaining('/runners/runner-1'),
    );
  });

  it('shows the runner of the job with no link to a user who may not read the apps', async () => {
    permissionsStore.setState({
      permissions: {
        scopes: [
          {
            scope: PermissionScope.SYSTEM,
            scopeId: '',
            access: { kind: 'restricted', permissions: [Permission.READ_JOB] },
          },
        ],
      },
    });

    await renderPage(job({ runnerId: 'runner-1' }));

    expect(screen.getByText('runner-1')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'runner-1' })).not.toBeInTheDocument();
    expect(runnerAvatar(document.body)?.querySelector('svg')).toHaveClass('lucide-bot');
  });

  it('shows the icon that an admin chose for the runner, in the facts and in the details', async () => {
    await renderPage(
      job({ runnerId: 'runner-1' }),
      '',
      [],
      runnerDetails({ kind: 'glyph', name: 'server', color: 'chart-3' }),
    );

    const facts = screen.getByRole('list', { name: 'Facts of the job' });
    await within(facts).findByRole('link', { name: 'pc-windows' });
    // The chosen icon cross-fades with the default one, which leaves at the end of its fade.
    endTransitions();
    await vi.waitFor(() =>
      expect(runnerAvatar(facts)?.querySelector('svg')).toHaveClass('lucide-server'),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Details' }));

    const run = screen.getByRole('region', { name: 'Run' });
    expect(runnerAvatar(run)?.querySelector('svg')).toHaveClass('lucide-server');
  });

  it('shows the image that an admin chose for the runner', async () => {
    await renderPage(
      job({ runnerId: 'runner-1' }),
      '',
      [],
      runnerDetails({ kind: 'image', imageId: 'img-1' }),
    );

    const facts = screen.getByRole('list', { name: 'Facts of the job' });
    await within(facts).findByRole('link', { name: 'pc-windows' });
    expect(runnerAvatar(facts)?.querySelector('img')).toHaveAttribute(
      'src',
      expect.stringContaining('/images/img-1'),
    );
  });

  it('shows the default icon of a runner, not a server, for a runner with no icon', async () => {
    await renderPage(job({ runnerId: 'runner-1' }), '', [], runnerDetails());

    const facts = screen.getByRole('list', { name: 'Facts of the job' });
    await within(facts).findByRole('link', { name: 'pc-windows' });
    expect(runnerAvatar(facts)?.querySelector('svg')).toHaveClass('lucide-bot');
    expect(facts.querySelector('.lucide-server')).not.toBeInTheDocument();
  });

  it('names the online runners that cannot get the code of a waiting job, with a link', async () => {
    await renderPage(
      job({
        status: 'pending',
        startedAt: undefined,
        finishedAt: undefined,
        waitingReason: 'NO_AGENT_WITH_CHECKOUT',
        unfitRunners: [
          { id: 'a-old', name: 'build-old', version: '0.7.0-rc.1', reason: 'update-runner' },
          { id: 'a-nogit', name: 'build-nogit', version: '0.7.0', reason: 'install-git' },
        ],
      }),
    );

    expect(
      screen.getByText("These runners are online but can't check out this job's code"),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'build-old' })).toHaveAttribute(
      'href',
      expect.stringContaining('/runners/a-old'),
    );
    expect(screen.getByText('Update the runner')).toBeInTheDocument();
    expect(screen.getByText('Install Git on its machine')).toBeInTheDocument();
  });

  it('tells that the online runners cannot send the files that a waiting job keeps', async () => {
    await renderPage(
      job({
        status: 'pending',
        startedAt: undefined,
        finishedAt: undefined,
        waitingReason: 'NO_AGENT_WITH_ARTIFACTS',
        unfitRunners: [
          { id: 'a-old', name: 'build-old', version: '0.8.7', reason: 'update-runner' },
        ],
      }),
    );

    expect(
      screen.getByText("These runners are online but can't send this job's files"),
    ).toBeInTheDocument();
    expect(screen.getByText('no runner that can send files is online')).toBeInTheDocument();
    expect(screen.getByText('Update the runner')).toBeInTheDocument();
  });

  describe('the files of the job', () => {
    const withFiles = (overrides: Partial<JobEntity> = {}) =>
      job({
        nodes: [{ id: 'build', kind: 'run', deps: [], ports: [], keepsFiles: true }],
        files: { mode: 'on', limitBytes: 1, nodes: [] },
        ...overrides,
      });

    it('are above the log', async () => {
      await renderPage(withFiles({ status: 'running', finishedAt: undefined }));

      const files = screen.getByRole('region', { name: 'Files' });
      expect(files).toHaveTextContent('build');
      expect(
        files.compareDocumentPosition(screen.getByTestId('job-log-viewer')) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it('have no block when no node declares files', async () => {
      await renderPage(job());

      expect(screen.queryByRole('region', { name: 'Files' })).not.toBeInTheDocument();
    });

    it('do not show to a person who cannot read the logs, and the page says it', async () => {
      permissionsStore.setState({
        permissions: {
          scopes: [
            {
              scope: PermissionScope.SYSTEM,
              scopeId: '',
              access: { kind: 'restricted', permissions: [Permission.READ_JOB] },
            },
          ],
        },
      });
      await renderPage(withFiles());

      expect(screen.queryByRole('region', { name: 'Files' })).not.toBeInTheDocument();
      expect(
        screen.getByText("You don't have permission to view this job's logs and files"),
      ).toBeInTheDocument();
    });
  });

  it('shows the labels that a waiting job asks in its details, and why it waits', async () => {
    await renderPage(
      job({
        status: 'pending',
        startedAt: undefined,
        finishedAt: undefined,
        runnerLabels: ['deploy', 'linux'],
        waitingReason: 'NO_AGENT_WITH_LABELS',
      }),
    );

    expect(
      screen.getByText('Waiting for a runner with the labels deploy, linux'),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Details' }));

    const labels = screen.getByRole('list', { name: 'Labels' });
    expect(
      within(labels)
        .getAllByRole('listitem')
        .map(item => item.textContent?.trim()),
    ).toEqual(['deploy', 'linux']);
  });

  describe('the node of the log', () => {
    it('shows the whole job when the URL names no node', async () => {
      await renderPage(job());

      expect(shownNode()).toBe('whole job');
      expect(nodeRow(/Whole job/)).toHaveAttribute('aria-pressed', 'true');
    });

    it('opens the node that the URL names', async () => {
      await renderPage(job(), '?node=test');

      expect(shownNode()).toBe('test');
      expect(nodeRow(/test/)).toHaveAttribute('aria-pressed', 'true');
      expect(nodeRow(/Whole job/)).toHaveAttribute('aria-pressed', 'false');
    });

    it('opens the first node of an old link that named several', async () => {
      await renderPage(job(), '?nodes=test,build');

      expect(shownNode()).toBe('build');
    });

    it('shows the whole job for a node that the job does not have', async () => {
      await renderPage(job(), '?node=ghost');

      expect(shownNode()).toBe('whole job');
      expect(screen.getByRole('region', { name: 'Whole job' })).toBeInTheDocument();
      expect(nodeRow(/Whole job/)).toHaveAttribute('aria-pressed', 'true');
    });

    it('shows the log of the node picked in the list, and writes it in the URL', async () => {
      await renderPage(job());

      await userEvent.click(nodeRow(/build/));

      await waitFor(() => expect(shownNode()).toBe('build'));
      expect(lastUrl()).toBe(`${PATHNAME}?node=build`);
      expect(nodeRow(/build/)).toHaveAttribute('aria-pressed', 'true');
    });

    it('shows the lines of the runner as a built-in step only when the log has some, and opens them', async () => {
      await renderPage(job(), '', [logLine('hook starts', '.runner'), logLine('compile', 'build')]);

      expect(
        await within(nodeList()).findByRole('button', { name: /runner built in/ }),
      ).toBeInTheDocument();
      await userEvent.click(nodeRow(/runner built in/));

      await waitFor(() => expect(shownNode()).toBe('.runner'));
      expect(lastUrl()).toBe(`${PATHNAME}?node=.runner`);
      expect(screen.getByRole('region', { name: 'runner' })).toBeInTheDocument();
    });

    it('shows no runner step for a job whose log has no line of the runner', async () => {
      await renderPage(job(), '', [logLine('error: no cache', 'build')]);

      expect(await within(nodeRow(/build/)).findByText('1 error')).toBeInTheDocument();
      expect(within(nodeList()).queryByRole('button', { name: /runner/ })).not.toBeInTheDocument();
    });

    it('shows the whole job for a link to the runner lines of a job that has none', async () => {
      await renderPage(job(), '?node=.runner', [logLine('error: no cache', 'build')]);

      expect(await within(nodeRow(/build/)).findByText('1 error')).toBeInTheDocument();
      expect(shownNode()).toBe('whole job');
      expect(screen.getByRole('region', { name: 'Whole job' })).toBeInTheDocument();
      expect(nodeRow(/Whole job/)).toHaveAttribute('aria-pressed', 'true');
      expect(within(nodeList()).queryByRole('button', { name: /runner/ })).not.toBeInTheDocument();
    });

    it('opens a link to the runner lines once the log has them', async () => {
      await renderPage(job(), '?node=.runner', [logLine('hook starts', '.runner')]);

      await waitFor(() => expect(shownNode()).toBe('.runner'));
      expect(screen.getByRole('region', { name: 'runner' })).toBeInTheDocument();
      expect(nodeRow(/runner built in/)).toHaveAttribute('aria-pressed', 'true');
    });

    it('comes back to the whole job from its row', async () => {
      await renderPage(job(), '?node=build');

      await userEvent.click(nodeRow(/Whole job/));

      await waitFor(() => expect(shownNode()).toBe('whole job'));
      expect(lastUrl()).toBe(`${PATHNAME}?node=all`);
    });

    it('reads one stream for the whole job, whatever the node', async () => {
      await renderPage(job(), '?node=build');

      await userEvent.click(nodeRow(/test/));

      expect(tailLogs).toHaveBeenCalledTimes(1);
      expect(tailLogs).toHaveBeenCalledWith('job-1', undefined);
    });

    it('shows the number of errors of each node in the list', async () => {
      await renderPage(job(), '', [
        logLine('compile', 'build'),
        logLine('error: 2 tests failed', 'test'),
        logLine('FAILED tests::login', 'test'),
      ]);

      expect(await within(nodeRow(/test/)).findByText('2 errors')).toBeInTheDocument();
      expect(within(nodeRow(/Whole job/)).getByText('2 errors')).toBeInTheDocument();
      expect(within(nodeRow(/build/)).queryByText(/errors?$/)).not.toBeInTheDocument();
    });

    it('shows the attempt of a node that can retry in its row', async () => {
      await renderPage(job());

      expect(within(nodeRow(/test/)).getByText('Attempt 3/3')).toBeInTheDocument();
      expect(screen.queryByText(/Attempt \d+\/1/)).not.toBeInTheDocument();
    });

    it('shows a skipped node as skipped, with no attempt when it did not start', async () => {
      await renderPage(
        job({
          nodeExecutions: [
            { id: 'test', state: 'skipped', attempts: 0, maxAttempts: 3, ports: [] },
          ],
        }),
      );

      expect(within(nodeRow(/test/)).getByRole('img', { name: 'Skipped' })).toBeInTheDocument();
      expect(screen.queryByText(/^Attempt/)).not.toBeInTheDocument();
    });

    it('shows the list as a select above the log on a narrow screen', async () => {
      await renderPage(job(), '?node=test');

      giveThePageWidth(500);

      expect(screen.getByRole('combobox', { name: 'Node of the log' })).toHaveTextContent('test');
      expect(screen.queryByRole('navigation', { name: 'Node executions' })).not.toBeInTheDocument();
      expect(shownNode()).toBe('test');
    });
  });

  describe('the full screen', () => {
    it('opens from the URL, so a shared link opens the same view', async () => {
      await renderPage(job(), '?node=test&fullscreen=1');

      expect(screen.getByRole('button', { name: 'Exit full screen' })).toBeInTheDocument();
      expect(shownNode()).toBe('test');
    });

    it('keeps the node in the URL when it opens, and drops only itself when it closes', async () => {
      await renderPage(job(), '?node=test');

      await userEvent.click(screen.getByRole('button', { name: 'Full screen' }));
      expect(lastUrl()).toBe(`${PATHNAME}?node=test&fullscreen=1`);

      await userEvent.click(await screen.findByRole('button', { name: 'Exit full screen' }));
      expect(lastUrl()).toBe(`${PATHNAME}?node=test`);
    });
  });

  it('hides the logs, keeping the job itself, without READ_JOB_LOGS', async () => {
    permissionsStore.setState({
      permissions: {
        scopes: [
          {
            scope: PermissionScope.SYSTEM,
            scopeId: '',
            access: { kind: 'restricted', permissions: [Permission.READ_JOB] },
          },
        ],
      },
    });

    await renderPage(job());

    expect(
      screen.getByText("You don't have permission to view this job's logs"),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('job-log-viewer')).not.toBeInTheDocument();
    expect(tailLogs).not.toHaveBeenCalled();
    // The job itself is still there: only its output is withheld.
    expect(screen.getByText('Success')).toBeInTheDocument();
  });

  it('re-runs an ended job and opens the new one', async () => {
    await renderPage(job());

    await userEvent.click(screen.getByRole('button', { name: 'Re-run' }));

    await waitFor(() => expect(rerun).toHaveBeenCalledWith('job-1'));
    await waitFor(() =>
      expect(navigator.navigate.mock.calls.at(-1)?.[0]).toMatch(
        /\/pipelines\/pipeline-1\/jobs\/job-2$/,
      ),
    );
  });

  it('offers no re-run for a job that runs', async () => {
    await renderPage(job({ status: 'running', finishedAt: undefined }));

    expect(screen.queryByRole('button', { name: 'Re-run' })).not.toBeInTheDocument();
  });

  it('offers no re-run to a runner of the pipeline without the re-run of a job (CREATE_JOB)', async () => {
    permissionsStore.setState({
      permissions: {
        scopes: [
          {
            scope: PermissionScope.SYSTEM,
            scopeId: '',
            access: {
              kind: 'restricted',
              permissions: [Permission.READ_JOB, Permission.RUN_PIPELINE],
            },
          },
        ],
      },
    });

    await renderPage(job());

    expect(screen.queryByRole('button', { name: 'Re-run' })).not.toBeInTheDocument();
  });

  it('reports an error instead of an empty page when the job cannot be read', async () => {
    restoreRegistry = withRegistry({
      jobs: {
        jobsRepository: {
          getById: vi.fn().mockRejectedValue(new ScyllaError('boom')),
        } as unknown as JobsRepository,
      },
    });
    navigator = installTestNavigator({ pathname: '/acme/jobs/job-1' });

    render(JobDetailsPage, { jobId: 'job-1' });

    expect(await screen.findByText("We couldn't load this job")).toBeInTheDocument();
    // The header stays, with no bar that waits for a job.
    const header = screen.getByRole('heading', { level: 1, name: 'Job' }).closest('header')!;
    expect(header.querySelector('[data-slot="skeleton"]')).not.toBeInTheDocument();
  });

  it('keeps the job when a refresh fails, and leaves the page when the job is gone', async () => {
    const getById = vi.fn().mockResolvedValue(job());
    restoreRegistry = withRegistry({
      jobs: { jobsRepository: { getById } as unknown as JobsRepository },
    });
    navigator = installTestNavigator({ pathname: PATHNAME });
    permissionsStore.setState({ permissions: null });
    render(JobDetailsPage, { jobId: 'job-1' });
    const title = await screen.findByRole('heading', { name: 'Job' });

    getById.mockRejectedValue(new ScyllaError('boom', { code: 'UNAVAILABLE' }));
    await cache.queryClient.refetchQueries();

    expect(getById).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Job' })).toBe(title);

    getById.mockRejectedValue(new ScyllaError('gone', { code: 'NOT_FOUND' }));
    await cache.queryClient.refetchQueries();

    await waitFor(() => expect(navigator.navigate).toHaveBeenCalled());
  });

  it('refuses to query at all without a job id', async () => {
    const getById = vi.fn();
    restoreRegistry = withRegistry({
      jobs: { jobsRepository: { getById } as unknown as JobsRepository },
    });
    navigator = installTestNavigator({ pathname: '/acme/jobs' });

    render(JobDetailsPage, {});

    expect(await screen.findByText('Job ID is missing')).toBeInTheDocument();
    expect(getById).not.toHaveBeenCalled();
  });

  describe('the graph of the job', () => {
    // `deploy` waits for `build` and `is-main:true`; `notify` takes the failure of `test`.
    const conditional = (overrides: Partial<JobEntity> = {}) =>
      job({
        status: 'failed',
        nodes: [
          { id: 'build', kind: 'run', deps: [], ports: [] },
          { id: 'is-main', kind: 'switch', deps: [{ node: 'build' }], ports: ['true', 'false'] },
          {
            id: 'deploy',
            kind: 'run',
            deps: [{ node: 'build' }, { node: 'is-main', port: 'true' }],
            ports: [],
          },
          { id: 'test', kind: 'run', deps: [{ node: 'build' }], ports: [] },
          { id: 'notify', kind: 'run', deps: [{ node: 'test', port: 'error' }], ports: [] },
        ],
        nodeExecutions: [
          { id: 'build', state: 'completed', attempts: 1, maxAttempts: 1, ports: [] },
          { id: 'is-main', state: 'completed', attempts: 1, maxAttempts: 1, ports: ['false'] },
          { id: 'deploy', state: 'skipped', attempts: 0, maxAttempts: 1, ports: [] },
          { id: 'test', state: 'failed', attempts: 1, maxAttempts: 1, ports: [] },
          { id: 'notify', state: 'completed', attempts: 1, maxAttempts: 1, ports: [] },
        ],
        ...overrides,
      });

    const graph = () => screen.queryByRole('region', { name: 'Graph of the job' });
    const graphNode = (id: string) =>
      within(graph()!).getByRole('button', { name: `Open the logs of ${id}` });
    const showGraph = () => userEvent.click(screen.getByRole('radio', { name: 'Graph' }));

    it('shows the list first, and the graph in its place on demand, as a saved choice', async () => {
      await renderPage(conditional());

      expect(graph()).not.toBeInTheDocument();
      await showGraph();

      expect(graph()).toBeInTheDocument();
      expect(screen.queryByRole('navigation', { name: 'Node executions' })).not.toBeInTheDocument();
      expect(JSON.parse(localStorage.getItem('scylla.job-log.display') ?? '{}')).toMatchObject({
        nodeView: 'graph',
      });
    });

    it('draws a node not taken grey and dashed', async () => {
      await renderPage(conditional());
      await showGraph();

      // The button is the content of the node: the frame around it is dashed.
      expect(graphNode('deploy').parentElement).toHaveClass('border-dashed');
      expect(graphNode('deploy')).toHaveTextContent('Not taken');
      expect(graphNode('build').parentElement).not.toHaveClass('border-dashed');
    });

    it('gives a node the colour of its run, and a light that turns to a running one only', async () => {
      const { nodeExecutions } = conditional();
      await renderPage(
        conditional({
          status: 'running',
          nodeExecutions: nodeExecutions.map(execution =>
            execution.id === 'notify' ? { ...execution, state: 'running' } : execution,
          ),
        }),
      );
      await showGraph();

      const light = (id: string) =>
        graphNode(id).parentElement!.querySelector('[data-slot="running-border"]');
      expect(graphNode('build').parentElement).toHaveClass('border-status-passed');
      expect(graphNode('test').parentElement).toHaveClass('border-status-failed');
      expect(light('notify')).toBeInTheDocument();
      expect(light('build')).not.toBeInTheDocument();
    });

    it('opens the log of a node clicked in the graph, and marks it', async () => {
      await renderPage(conditional());
      await showGraph();

      await userEvent.click(graphNode('test'));

      await waitFor(() => expect(shownNode()).toBe('test'));
      expect(lastUrl()).toBe(`${PATHNAME}?node=test`);
      expect(graphNode('test')).toHaveAttribute('aria-pressed', 'true');
    });

    it('opens the log panel on a click only, and closes it', async () => {
      await renderPage(conditional());
      await showGraph();
      expect(screen.queryByTestId('job-log-viewer')).not.toBeInTheDocument();

      await userEvent.click(graphNode('test'));
      await userEvent.click(await screen.findByRole('button', { name: 'Close the log' }));

      expect(screen.queryByTestId('job-log-viewer')).not.toBeInTheDocument();
      expect(lastUrl()).toBe(PATHNAME);
      expect(graphNode('test')).toHaveAttribute('aria-pressed', 'false');
    });

    it('opens the whole job log from the start node of the graph', async () => {
      await renderPage(conditional());
      await showGraph();

      await userEvent.click(screen.getByRole('button', { name: /Whole job/ }));

      expect(lastUrl()).toBe(`${PATHNAME}?node=all`);
      expect(screen.getByTestId('job-log-viewer')).toBeInTheDocument();
    });

    it('says above the log that a node was not taken, or where its failure went', async () => {
      const rendered = await renderPage(conditional(), '?node=deploy');
      expect(screen.getByTestId('job-log-viewer')).toHaveTextContent(
        'Not taken: the path did not reach it',
      );
      rendered.unmount();

      await renderPage(conditional(), '?node=test');
      expect(screen.getByTestId('job-log-viewer')).toHaveTextContent(
        'The failure went to the error output: notify.',
      );
    });

    it('names the ports that a switch chose, above its log', async () => {
      await renderPage(conditional(), '?node=is-main');

      expect(screen.getByTestId('job-log-viewer')).toHaveTextContent('Ports chosen: false');
    });

    it('offers no graph for a job from before the snapshot of the nodes', async () => {
      await renderPage(job());

      expect(screen.queryByRole('radio', { name: 'Graph' })).not.toBeInTheDocument();
    });
  });
});
