import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import type * as UiState from '@scylla/ui/state';
import { selectionStore } from '@scylla/ui/stores';
import { loadJobsPage } from '@base/features/jobs';
import { sizeListSkeletons, skeletonCardHeights } from '@test/layout.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { findFloating, render, withQueryClient, withRegistry } from '@test/render.ts';
import PipelineJobsPage from './PipelineJobs.page.svelte';

/** False: the box of the list has no height yet, so the page does not know its size. */
const box = vi.hoisted(() => ({ measured: true }));
vi.mock('@scylla/ui/state', async importOriginal => {
  const state = await importOriginal<typeof UiState>();
  return {
    ...state,
    createPagination: (...options: Parameters<typeof UiState.createPagination>) => {
      const pagination = state.createPagination(...options);
      return new Proxy(pagination, {
        get: (target, key) =>
          key === 'isPageSizeReady' && !box.measured ? false : Reflect.get(target, key),
      });
    },
  };
});
vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() } }));

const link = {
  projectId: 'project-1',
  provider: 'gitlab',
  fullName: 'acme/api',
  defaultBranch: 'main',
  reportsEnabled: false,
};

const empty = {
  items: [],
  pagination: {
    totalCount: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
    hasNext: false,
    hasPrevious: false,
  },
};

let teardown: Array<() => void> = [];
/** One pipeline for each test: the page remembers the columns of a list by its pipeline. */
let pipelineId = '';
let pipelineCount = 0;
let getByPipelineId: ReturnType<typeof vi.fn<(...args: unknown[]) => Promise<unknown>>>;
let run: ReturnType<typeof vi.fn>;

const setUp = (linked: unknown, search = '', jobs: Promise<unknown> = Promise.resolve(empty)) => {
  getByPipelineId = vi.fn().mockReturnValue(jobs);
  run = vi.fn().mockResolvedValue({ needsContainer: false });
  const cache = withQueryClient();
  const navigator = installTestNavigator({
    pathname: `/acme/projects/project-1/pipelines/${pipelineId}/jobs`,
    search,
  });
  teardown = [
    cache.restore,
    navigator.restore,
    withRegistry({
      jobs: { jobsRepository: { getByPipelineId } },
      pipeline: {
        pipelineRepository: {
          run,
          getWithLayout: () => new Promise(() => {}),
        },
      },
      integrations: {
        repositoryLinkRepository: {
          getByProject: () => Promise.resolve(linked),
          listRefs: () =>
            Promise.resolve({
              refs: [
                { name: 'main', kind: 'branch', sha: 'a1b2c3d4', defaultBranch: true, webUrl: '' },
                {
                  name: 'feature/login',
                  kind: 'branch',
                  sha: 'b2c3d4e5',
                  defaultBranch: false,
                  webUrl: '',
                },
              ],
              nextPageToken: '',
            }),
        },
      },
      apps: { appsRepository: { listApps: () => Promise.resolve([]) } },
    }),
  ];
  render(PipelineJobsPage, { projectId: 'project-1', pipelineId });
};

beforeAll(async () => {
  // The page of `jobs` is a loader: load it once, before a `findBy*` waits for it.
  await loadJobsPage();
});

beforeEach(() => {
  pipelineId = `pipeline-${++pipelineCount}`;
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
  contextStore.setState({
    workspace: { id: 'org-1', name: 'Acme', slug: 'acme' },
    project: { id: 'project-1', name: 'api' },
    pipeline: { id: pipelineId, name: 'build' },
  });
});

afterEach(() => {
  box.measured = true;
  teardown.forEach(restore => restore());
});

const lastFilter = () => getByPipelineId.mock.calls.at(-1)?.[2];

const emptyState = async () =>
  (await screen.findByText('No jobs found')).closest<HTMLElement>('[data-slot="empty-state"]')!;
/** The Run of the header: the empty list has its own. */
const headerRun = () => document.querySelector<HTMLElement>('[data-part="feature-header-new"]')!;

describe('PipelineJobsPage', () => {
  it('shapes the loading state as the table of the jobs, with rows of the height of a job', async () => {
    setUp(null, '', new Promise(() => {}));

    const skeleton = await screen.findByRole('status', { name: 'Loading…' });
    expect(skeleton).toHaveAttribute('data-variant', 'table');
    const rows = skeleton.querySelectorAll<HTMLElement>('[data-part="list-skeleton-row"]');
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row.style.height).toBe('56px');
  });

  it('gives the shadow of the cards 4 px of room on the four sides of the box that scrolls', async () => {
    setUp(null, '', new Promise(() => {}));

    const skeleton = await screen.findByRole('status', { name: 'Loading…' });
    const scroller = skeleton.parentElement?.parentElement;
    expect(scroller).toHaveClass('overflow-auto', '-m-1', 'p-1');
  });

  const listOf = (source?: object) =>
    Promise.resolve({
      ...empty,
      items: [
        {
          id: 'job-1',
          pipelineId,
          status: 'completed',
          nodes: [],
          nodeExecutions: [],
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:01:00.000Z',
          source,
        },
      ],
    });
  const commit = { provider: 'gitlab', sha: 'a1b2c3d4', branch: 'main', tag: '', pullRequests: [] };
  const pending = () => new Promise(() => {});
  /** Leaves the page and opens the jobs of `pipeline` with an empty cache. */
  const open = async (pipeline: string, jobs: Promise<unknown>) => {
    cleanup();
    teardown.forEach(restore => restore());
    pipelineId = pipeline;
    setUp(null, '', jobs);
    await screen.findByRole('status', { name: 'Loading…' });
  };

  it.each([
    [333, '160px', '210px'],
    [399, '160px', '210px'],
    [400, '134px', '184px'],
  ])(
    'sizes the skeleton cards in a box of %i px with the Source column that this list had',
    async (width, plain, withSource) => {
      const [first, second] = [`${pipelineId}-git`, `${pipelineId}-plain`];
      sizeListSkeletons(width);
      await open(first, pending());
      expect(new Set(skeletonCardHeights())).toEqual(new Set([plain]));

      await open(first, listOf(commit));
      await screen.findByText('job-1');
      await open(first, pending());
      expect(new Set(skeletonCardHeights())).toEqual(new Set([withSource]));

      // The list of another pipeline does not take the Source column of the first one.
      await open(second, pending());
      expect(new Set(skeletonCardHeights())).toEqual(new Set([plain]));
      await open(second, listOf());
      await screen.findByText('job-1');

      // And the first one keeps its own.
      await open(first, pending());
      expect(new Set(skeletonCardHeights())).toEqual(new Set([withSource]));
    },
  );

  it('forgets the Source column of a list that has it no more', async () => {
    // In a box of 789 px, only the table with the Source column is cards.
    sizeListSkeletons(789);
    await open(pipelineId, listOf(commit));
    await screen.findByText('job-1');
    await open(pipelineId, pending());
    expect(new Set(skeletonCardHeights())).toEqual(new Set(['184px']));

    await open(pipelineId, listOf());
    await screen.findByText('job-1');
    await open(pipelineId, pending());
    expect(skeletonCardHeights()).toEqual([]);
  });

  it('sizes the skeleton cards with the jobs of the cache while the size of the page is unknown', async () => {
    sizeListSkeletons(333);
    box.measured = false;
    await open(pipelineId, listOf(commit));

    await waitFor(() => expect(new Set(skeletonCardHeights())).toEqual(new Set(['210px'])));
    expect(screen.queryByText('job-1')).not.toBeInTheDocument();
  });

  it('keeps the columns when the page changes: one job of the list has a commit', async () => {
    const jobs = Array.from({ length: 40 }, (_, index) => ({
      id: `job-${index}`,
      pipelineId,
      status: 'completed',
      nodes: [],
      nodeExecutions: [],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:01:00.000Z',
      ...(index === 0 && {
        source: {
          provider: 'github',
          repository: 'acme/api',
          repositoryUrl: '',
          sha: '9f8e7d6c5b4a9f8e7d6c5b4a9f8e7d6c5b4a9f8e',
          commitUrl: '',
          branch: 'main',
          tag: '',
          pullRequests: [],
          fromFork: false,
          forkRepository: '',
          authorLogin: 'lea-martin',
          authorAvatarUrl: '',
          title: 'Refactor session store',
          event: 'push',
        },
      }),
    }));
    setUp(null, '', Promise.resolve({ ...empty, items: jobs }));
    await screen.findByText('Refactor session store');

    await userEvent.click(screen.getByRole('button', { name: /next/i }));

    await waitFor(() => expect(screen.queryByText('Refactor session store')).toBeNull());
    expect(screen.getByRole('columnheader', { name: 'Source' })).toBeInTheDocument();
  });

  it('offers no filter when the project has no linked repository: its jobs have no commit', async () => {
    setUp(null);

    await screen.findByText('No jobs found');

    expect(screen.queryByRole('group', { name: 'Filter the jobs' })).not.toBeInTheDocument();
    expect(lastFilter()).toBeUndefined();
  });

  it('filters the jobs on the event, the author and the pull request, and clears the filters', async () => {
    setUp(link);
    await screen.findByRole('group', { name: 'Filter the jobs' });

    await userEvent.click(screen.getByRole('combobox', { name: 'Event' }));
    await userEvent.click(await findFloating('option', 'Pull request'));
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Author login' }),
      'lea-martin{Enter}',
    );
    await userEvent.type(screen.getByRole('spinbutton', { name: 'PR number' }), '51{Enter}');

    await waitFor(() =>
      expect(lastFilter()).toEqual({
        event: 'pull_request',
        authorLogin: 'lea-martin',
        pullRequest: 51,
      }),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

    await waitFor(() => expect(lastFilter()).toEqual({}));
    expect(screen.getByRole('textbox', { name: 'Author login' })).toHaveValue('');
  });

  it('opens with the filters of the link, so that a copied link shows the same jobs', async () => {
    setUp(link, '?event=pull_request&author=lea-martin&pr=51');
    await screen.findByRole('group', { name: 'Filter the jobs' });

    await waitFor(() =>
      expect(lastFilter()).toEqual({
        event: 'pull_request',
        authorLogin: 'lea-martin',
        pullRequest: 51,
      }),
    );
    expect(screen.getByRole('textbox', { name: 'Author login' })).toHaveValue('lea-martin');
    expect(screen.getByRole('spinbutton', { name: 'PR number' })).toHaveValue(51);
  });

  it('asks which commit to run, and says that the reports of the repository are off', async () => {
    setUp(link);
    await screen.findByRole('group', { name: 'Filter the jobs' });

    await userEvent.click(headerRun());

    const dialog = await screen.findByRole('dialog', { name: 'Run build' });
    expect(dialog).toHaveTextContent(
      'The reports of this repository are off: the provider gets no result.',
    );
  });

  it('offers Run in the empty list of a pipeline with no job, for this pipeline', async () => {
    setUp(link);

    await userEvent.click(within(await emptyState()).getByRole('button', { name: 'Run' }));

    expect(await screen.findByRole('dialog', { name: 'Run build' })).toBeInTheDocument();
  });

  it('shows no Run in the empty list when a filter matches no job', async () => {
    setUp(link, '?event=pull_request');

    expect(within(await emptyState()).queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows no Run in the empty list to a person who may not run the pipeline', async () => {
    permissionsStore.setState({
      permissions: {
        scopes: [
          {
            scope: PermissionScope.PROJECT,
            scopeId: 'project-1',
            access: { kind: 'restricted', permissions: [Permission.LIST_JOBS_BY_PIPELINE] },
          },
        ],
      },
    });
    setUp(null);

    expect(within(await emptyState()).queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('the selection of the jobs', () => {
  const jobsOf = (pipeline: string, count = 40) =>
    Array.from({ length: count }, (_, index) => ({
      id: `${pipeline}-${String(index).padStart(2, '0')}`,
      pipelineId: pipeline,
      status: 'completed',
      nodes: [],
      nodeExecutions: [],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:01:00.000Z',
    }));
  const rows = () => document.querySelectorAll<HTMLElement>('tr[data-part="data-table-row"]');
  const selectFirst = async () => {
    await waitFor(() => expect(rows().length).toBeGreaterThan(1));
    await userEvent.click(rows()[0]);
  };
  const selected = () => selectionStore.getState().selectedIds.jobs ?? [];
  const clear = () => screen.queryByRole('button', { name: 'Clear' });

  beforeEach(() => selectionStore.setState({ selectedIds: {} }));

  it('ends with the pipeline: another pipeline has nothing to delete', async () => {
    setUp(null, '', Promise.resolve({ ...empty, items: jobsOf(pipelineId) }));
    await selectFirst();
    expect(clear()).toBeInTheDocument();
    cleanup();

    const other = `${pipelineId}-other`;
    getByPipelineId.mockResolvedValue({ ...empty, items: jobsOf(other) });
    render(PipelineJobsPage, { projectId: 'project-1', pipelineId: other });
    await waitFor(() => expect(rows().length).toBeGreaterThan(1));

    expect(clear()).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('ends with the page of the list, also on the way back', async () => {
    setUp(null, '', Promise.resolve({ ...empty, items: jobsOf(pipelineId) }));
    await selectFirst();
    expect(selected()).toEqual([`${pipelineId}-00`]);

    await userEvent.click(screen.getByRole('button', { name: /next/i }));
    await waitFor(() => expect(selected()).toEqual([]));
    expect(rows()[0]).not.toHaveTextContent(jobsOf(pipelineId)[0].id.slice(-8));

    await userEvent.click(screen.getByRole('button', { name: /previous/i }));
    await waitFor(() => expect(rows()[0]).toHaveTextContent(jobsOf(pipelineId)[0].id.slice(-8)));
    expect(selected()).toEqual([]);
  });

  it('loses the job that a filter hides, also when the filter is cleared', async () => {
    setUp(link);
    const [hidden, kept] = jobsOf(pipelineId, 2);
    getByPipelineId.mockImplementation((_id, _page, filter) =>
      Promise.resolve({
        ...empty,
        items: (filter as { event?: string } | undefined)?.event ? [kept] : [hidden, kept],
      }),
    );
    await screen.findByRole('group', { name: 'Filter the jobs' });
    await selectFirst();
    expect(selected()).toEqual([hidden.id]);

    await userEvent.click(screen.getByRole('combobox', { name: 'Event' }));
    await userEvent.click(await findFloating('option', 'Pull request'));
    await waitFor(() => expect(rows()).toHaveLength(1));
    expect(selected()).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(rows()).toHaveLength(2));
    expect(selected()).toEqual([]);
  });
});
