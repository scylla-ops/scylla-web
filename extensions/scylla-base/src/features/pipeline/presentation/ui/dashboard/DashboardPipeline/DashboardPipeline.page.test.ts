import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { CARD_LAYOUT_WIDTH_PX, cardLayoutWidthOf } from '@scylla/ui';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { selectionStore } from '@scylla/ui/stores';
import { withAppQueryClient } from '@test/app-query-client.ts';
import { addRow, expectAddRow } from '@test/add-row.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { sizeListSkeletons, skeletonCardHeights } from '@test/layout.ts';
import { getQueryClient } from '@scylla/core-sdk';
import { findFloating, findTooltip, render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import DashboardPipelinePage from './DashboardPipeline.page.svelte';
import {
  pipelineColumns,
  type PipelineCells,
} from '../PipelineTable/pipeline-table.columns.ts';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() } }));

const EDITOR = { source: 'editor', filePath: '', fileErrorCount: 0 };

const pipelines = [
  { id: 'pipeline-1', projectId: 'project-1', name: 'nightly', nodeCount: 2, createdAt: '2026-09-01T10:00:00Z', updatedAt: '2026-09-01T10:00:00Z', origin: EDITOR },
  { id: 'pipeline-2', projectId: 'project-1', name: 'release', nodeCount: 1, createdAt: '2026-09-02T10:00:00Z', updatedAt: '2026-09-02T10:00:00Z', origin: EDITOR },
];

const filePipelines = [
  { ...pipelines[0], name: 'build', origin: { source: 'file', filePath: '.scylla/pipelines/build.toml', fileErrorCount: 3 } },
  { ...pipelines[1], name: 'deploy', origin: { source: 'file', filePath: '.scylla/pipelines/deploy.toml', fileErrorCount: 0, removedAt: '2026-09-04T10:00:00Z' } },
];

const link = {
  projectId: 'project-1',
  provider: 'github',
  fullName: 'acme/api',
  defaultBranch: 'main',
  reportsEnabled: true,
};

const job = {
  id: 'job-7',
  pipelineId: 'pipeline-1',
  status: 'completed',
  nodeExecutions: [],
  createdAt: '2026-09-03T10:00:00Z',
  updatedAt: '2026-09-03T10:05:00Z',
  startedAt: '2026-09-03T10:00:00Z',
  finishedAt: '2026-09-03T10:05:00Z',
};

const page = (items: readonly unknown[]) => ({
  items,
  pagination: { totalCount: items.length, page: 1, pageSize: 10, totalPages: 1, hasNext: false, hasPrevious: false },
});

let teardown: Array<() => void> = [];
let navigator: ReturnType<typeof installTestNavigator>;
let run: ReturnType<typeof vi.fn>;

/** Picks an item in the menu of the row of this pipeline. */
const pickAction = async (pipeline: string, item: string) => {
  await userEvent.click(screen.getByRole('button', { name: `Actions for ${pipeline}` }));
  await userEvent.click(await findFloating('menuitem', item));
};

const grantEverything = () =>
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });

const setUp = (
  getMetadataByProjectId: () => Promise<unknown>,
  linked: unknown = null,
  restoreCache = withQueryClient().restore,
) => {
  run = vi.fn().mockResolvedValue(undefined);
  teardown = [
    restoreCache,
    withRegistry({
      pipeline: {
        pipelineRepository: {
          getMetadataByProjectId,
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
                { name: 'main', kind: 'branch', sha: 'a1b2c3d4e5', defaultBranch: true, webUrl: '' },
                { name: 'v1.2.0', kind: 'tag', sha: 'f6e5d4c3b2', defaultBranch: false, webUrl: '' },
              ],
              nextPageToken: '',
            }),
        },
      },
      jobs: {
        jobsRepository: {
          getByPipelineId: (pipelineId: string) =>
            Promise.resolve(page(pipelineId === 'pipeline-1' ? [job] : [])),
        },
      },
      apps: { appsRepository: { listApps: () => Promise.resolve([]) } },
      project: {
        projectRepository: {
          getById: () =>
            Promise.resolve({
              id: 'project-1',
              workspaceId: 'org-1',
              name: 'web-app',
              icon: { kind: 'glyph', name: 'rocket', color: 'chart-2' },
            }),
        },
      },
    }),
  ];
  return render(DashboardPipelinePage, { projectId: 'project-1' });
};

beforeEach(() => {
  navigator = installTestNavigator({ pathname: '/acme/projects/project-1' });
  grantEverything();
  selectionStore.setState({ selectedIds: {} });
  contextStore.setState({
    workspace: { id: 'org-1', name: 'Acme', slug: null },
    project: { id: 'project-1', name: 'web' },
  });
});

afterEach(() => {
  teardown.forEach(restore => restore());
  navigator.restore();
});

describe('DashboardPipelinePage', () => {
  it('shows the rows of the table at their height while the list loads, as many as the page holds', () => {
    setUp(() => new Promise(() => {}));

    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    expect(skeleton).toHaveAttribute('data-variant', 'table');
    const rows = skeleton.querySelectorAll<HTMLElement>('[data-part="list-skeleton-row"]');
    // The size of a page before its measure.
    expect(rows).toHaveLength(5);
    expect(rows[0]?.style.height).toBe('80px');
  });

  it('shows skeleton cards of the height of the real ones, below the width where the table is cards', () => {
    const limit = cardLayoutWidthOf(pipelineColumns({} as PipelineCells));
    expect(CARD_LAYOUT_WIDTH_PX).toBe(limit);

    sizeListSkeletons(limit - 1);
    setUp(() => new Promise(() => {}));
    expect(skeletonCardHeights()).toEqual(Array(5).fill('162px'));
    cleanup();

    sizeListSkeletons(limit);
    setUp(() => new Promise(() => {}));
    expect(skeletonCardHeights()).toEqual([]);
  });

  it('gives the shadow of the cards 4 px of room on the four sides of the box that scrolls', () => {
    setUp(() => new Promise(() => {}));

    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    const scroller = skeleton.parentElement?.parentElement;
    expect(scroller).toHaveClass('overflow-auto', '-m-1', 'p-1');
  });

  it('lists the pipelines of the project with their count', async () => {
    setUp(() => Promise.resolve(page(pipelines)));

    expect(await screen.findByText('nightly')).toBeInTheDocument();
    expect(screen.getByText('release')).toBeInTheDocument();
  });

  it('shows the icon, the name and the repository of the project, and changes the icon from it', async () => {
    setUp(() => Promise.resolve(page(pipelines)), link);

    // In the header, under the one title of the page.
    const header = screen.getByRole('heading', { level: 1 }).closest('header')!;
    expect(await within(header).findByText('web-app')).toBeInTheDocument();
    expect(await within(header).findByText('acme/api')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Change the icon…' }));

    expect(await screen.findByRole('dialog', { name: 'Project icon' })).toBeInTheDocument();
  });

  it('says so when the project has no pipeline', async () => {
    setUp(() => Promise.resolve(page([])));

    expect(await screen.findByText('No pipeline found')).toBeInTheDocument();
  });

  it('offers "New pipeline" in the empty list, in the editor of this project', async () => {
    setUp(() => Promise.resolve(page([])));
    const empty = (await screen.findByText('No pipeline found')).closest('[data-slot="empty-state"]');

    await userEvent.click(within(empty as HTMLElement).getByRole('button', { name: 'New pipeline' }));

    expect(navigator.navigate).toHaveBeenCalledWith('/acme/projects/project-1/create', undefined);
  });

  it('offers the three starters in the empty list, each in the editor of this project', async () => {
    setUp(() => Promise.resolve(page([])));
    const empty = (await screen.findByText('No pipeline found')).closest('[data-slot="empty-state"]');
    const starters = within(empty as HTMLElement).getAllByRole('link');

    expect(starters.map(link => link.getAttribute('href'))).toEqual([
      '/acme/projects/project-1/create?starter=tests',
      '/acme/projects/project-1/create?starter=docker-image',
      '/acme/projects/project-1/create?starter=deploy',
    ]);
    expect(starters[0]).toHaveTextContent('Run the tests at each push');
    expect(starters[1]).toHaveTextContent('Build and push a Docker image');
    expect(starters[2]).toHaveTextContent('Deploy an app');
  });

  it('shows no "New pipeline" in the empty list to a person who may not create one', async () => {
    permissionsStore.setState({
      permissions: {
        scopes: [
          {
            scope: PermissionScope.PROJECT,
            scopeId: 'project-1',
            access: { kind: 'restricted', permissions: [Permission.LIST_PIPELINES_BY_PROJECT] },
          },
        ],
      },
    });
    setUp(() => Promise.resolve(page([])));
    const empty = (await screen.findByText('No pipeline found')).closest('[data-slot="empty-state"]');

    expect(within(empty as HTMLElement).queryByRole('button')).not.toBeInTheDocument();
    expect(within(empty as HTMLElement).queryByRole('link')).not.toBeInTheDocument();
  });

  it('shows the error of the backend when the list fails', async () => {
    setUp(() => Promise.reject(new ScyllaError('backend is down')));

    expect(await screen.findByText("We couldn't load the pipelines")).toBeInTheDocument();
    expect(screen.queryByText('nightly')).not.toBeInTheDocument();
  });

  it('shows the full error state of the page in the place of the table, and keeps it in place while "Try again" runs', async () => {
    let answer!: (value: unknown) => void;
    const list = vi
      .fn<() => Promise<unknown>>()
      .mockRejectedValueOnce(new ScyllaError('backend is down'))
      .mockReturnValueOnce(new Promise(resolve => (answer = resolve)));
    setUp(list);
    const alert = await screen.findByRole('alert');
    // The twins at this place (the empty state of the pipelines) are full: the error is full too.
    expect(alert).toHaveAttribute('data-size', 'default');

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('alert')).toBe(alert);
    expect(within(alert).getByRole('button', { name: 'Try again' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(within(alert).getByText('backend is down')).toBeInTheDocument();
    answer(page(pipelines));
    expect(await screen.findByText('nightly')).toBeInTheDocument();
  });

  it('keeps the empty state when a refresh of an empty list fails', async () => {
    const list = vi
      .fn<() => Promise<unknown>>()
      .mockResolvedValueOnce(page([]))
      .mockRejectedValue(new ScyllaError('backend is down'));
    setUp(list);
    await screen.findByText('No pipeline found');

    await getQueryClient().refetchQueries();

    expect(list).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
    expect(screen.getByText('No pipeline found')).toBeInTheDocument();
  });

  it('calls the list once when it fails in a frame taller than the smallest page', async () => {
    const frame = vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(800);
    let calls = 0;
    // A loop stops at the 10th call: with no limit, it fills the memory of the worker.
    const list = () => {
      calls += 1;
      return calls < 10 ? Promise.reject(new ScyllaError('down')) : new Promise(() => {});
    };
    setUp(list);
    teardown.push(() => frame.mockRestore());

    await new Promise(resolve => setTimeout(resolve, 100));

    expect(calls).toBe(1);
    expect(await screen.findByText("We couldn't load the pipelines")).toBeInTheDocument();
  });

  describe('when the layout gives a height that changes the page size', () => {
    let height: PropertyDescriptor | undefined;

    beforeEach(() => {
      height = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');
      Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
        configurable: true,
        get: () => 900,
      });
    });

    afterEach(() => {
      if (height) Object.defineProperty(HTMLElement.prototype, 'clientHeight', height);
      else Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
    });

    it('asks once and shows the error when the first load fails', async () => {
      const list = vi.fn(() => Promise.reject(new ScyllaError('backend is down')));
      setUp(list);

      expect(await screen.findByText("We couldn't load the pipelines")).toBeInTheDocument();
      await new Promise(resolve => setTimeout(resolve, 50));
      expect(list).toHaveBeenCalledTimes(1);
    });

    it('keeps the rows when a refetch fails', async () => {
      const list = vi
        .fn<() => Promise<unknown>>()
        .mockResolvedValueOnce(page(pipelines))
        .mockRejectedValue(new ScyllaError('backend is down'));
      setUp(list);
      expect(await screen.findByText('nightly')).toBeInTheDocument();

      await getQueryClient().refetchQueries({ type: 'active' });
      await new Promise(resolve => setTimeout(resolve, 50));

      expect(screen.getByText('nightly')).toBeInTheDocument();
      expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
      expect(list).toHaveBeenCalledTimes(2);
    });
  });

  describe('rows per page', () => {
    const many = Array.from({ length: 12 }, (_, index) => ({
      ...pipelines[0],
      id: `pipeline-${index + 1}`,
      name: `pipeline ${index + 1}`,
    }));

    afterEach(() => localStorage.clear());

    it('shows the rows that the person picks, and keeps the choice', async () => {
      setUp(() => Promise.resolve(page(many)));
      // No layout here: the auto size is 5 rows.
      expect(await screen.findByText('pipeline 5')).toBeInTheDocument();
      expect(screen.queryByText('pipeline 6')).not.toBeInTheDocument();

      const user = userEvent.setup();
      await user.click(screen.getByRole('combobox', { name: 'Rows per page' }));
      await user.click(await findFloating('option', '10'));

      expect(await screen.findByText('pipeline 10')).toBeInTheDocument();
      expect(screen.queryByText('pipeline 11')).not.toBeInTheDocument();
      expect(localStorage.getItem('scylla.pipelines.page-size')).toBe('10');
    });

    it('opens the page of the URL with the saved size, and writes the page it moves to', async () => {
      localStorage.setItem('scylla.pipelines.page-size', '10');
      navigator.restore();
      navigator = installTestNavigator({ pathname: '/acme/projects/project-1', search: '?page=2' });
      setUp(() => Promise.resolve(page(many)));

      expect(await screen.findByText('pipeline 11')).toBeInTheDocument();
      expect(screen.queryByText('pipeline 10')).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: /previous/i }));

      expect(await screen.findByText('pipeline 1')).toBeInTheDocument();
      expect(navigator.navigate).toHaveBeenLastCalledWith('/acme/projects/project-1', {
        replace: true,
      });
    });
  });

  it('shows the history of each pipeline as bars, and says so when a pipeline has no run', async () => {
    setUp(() => Promise.resolve(page(pipelines)));

    expect(await screen.findByRole('button', { name: 'Job job-7: Success' })).toBeInTheDocument();
    expect(screen.getByText('No run yet')).toBeInTheDocument();
  });

  it('starts the bars of the history at the left edge, and centers the notice of no run', async () => {
    setUp(() => Promise.resolve(page(pipelines)));

    const bar = await screen.findByRole('button', { name: 'Job job-7: Success' });

    expect(bar.parentElement).toHaveClass('justify-start');
    expect(bar.parentElement).not.toHaveClass('justify-center');
    expect(screen.getByText('No run yet').parentElement).toHaveClass(
      'items-center',
      'justify-center',
    );
  });

  it('opens a job from its bar in the history', async () => {
    setUp(() => Promise.resolve(page(pipelines)));

    await userEvent.click(await screen.findByRole('button', { name: 'Job job-7: Success' }));

    expect(navigator.navigate).toHaveBeenCalledWith(
      '/acme/projects/project-1/pipelines/pipeline-1/jobs/job-7',
      undefined,
    );
  });

  it('tells the user that the linked repository did not load: "Run" then asks for no commit', async () => {
    const report = vi.fn();
    const error = new ScyllaError('boom', { code: 'INTERNAL' });
    setUp(() => Promise.resolve(page(pipelines)), Promise.reject(error), withAppQueryClient(report));

    await waitFor(() =>
      expect(report).toHaveBeenCalledWith(error, 'query', { noData: true, toastsLoadError: true }),
    );
  });

  it('runs a pipeline from its row', async () => {
    setUp(() => Promise.resolve(page(pipelines)));
    await screen.findByText('nightly');

    await userEvent.click(screen.getByRole('button', { name: 'Run nightly' }));

    await waitFor(() => expect(run).toHaveBeenCalledWith('pipeline-1', undefined));
  });

  it('asks which commit to run when the project has a linked repository, the default branch first', async () => {
    setUp(() => Promise.resolve(page(pipelines)), link);
    await screen.findByText('nightly');
    // The link comes after the list: the Run of the row waits for it.
    await waitFor(() => expect(getQueryClient().getQueryData(['repository-link', 'project-1'])).toBeTruthy());

    await userEvent.click(screen.getByRole('button', { name: 'Run nightly' }));

    const dialog = await screen.findByRole('dialog', { name: 'Run nightly' });
    expect(dialog).toHaveTextContent('Scylla reports the result to GitHub on this commit.');
    expect(run).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Run' }));

    await waitFor(() =>
      expect(run).toHaveBeenCalledWith('pipeline-1', { kind: 'branch', name: 'main' }),
    );
  });

  it('runs at a typed SHA, and refuses a SHA that is not one', async () => {
    setUp(() => Promise.resolve(page(pipelines)), link);
    await screen.findByText('nightly');
    await waitFor(() => expect(getQueryClient().getQueryData(['repository-link', 'project-1'])).toBeTruthy());
    await userEvent.click(screen.getByRole('button', { name: 'Run nightly' }));
    const dialog = await screen.findByRole('dialog', { name: 'Run nightly' });

    await userEvent.click(within(dialog).getByRole('combobox', { name: 'Branch, tag or commit' }));
    // The list is in a floating layer, out of the accessibility tree of the dialog.
    const rows = await screen.findAllByRole('option', { hidden: true });
    await userEvent.click(rows.find(row => row.textContent?.includes('Use a commit SHA'))!);
    const field = within(dialog).getByRole('textbox', { name: 'Commit SHA' });
    const submit = within(dialog).getByRole('button', { name: 'Run' });

    expect(field).not.toHaveAccessibleDescription();
    await userEvent.click(submit);
    await waitFor(() => expect(field).toHaveFocus());
    expect(field).toHaveAccessibleDescription('Type the SHA of a commit.');

    await userEvent.type(field, 'main');
    await userEvent.click(submit);
    expect(run).not.toHaveBeenCalled();
    expect(dialog).toHaveTextContent('A SHA has only the characters 0 to 9 and a to f.');

    await userEvent.clear(field);
    await userEvent.type(field, 'A1B2C3D');
    await userEvent.click(submit);

    await waitFor(() =>
      expect(run).toHaveBeenCalledWith('pipeline-1', { kind: 'sha', sha: 'A1B2C3D' }),
    );
  });

  it('says which file pipelines have errors or left the default branch, and opens them read only', async () => {
    setUp(() => Promise.resolve(page(filePipelines)), link);
    await screen.findByText('build');

    expect(screen.getByText('Removed')).toBeInTheDocument();
    await userEvent.hover(await screen.findByText('3 errors'));
    expect(await findTooltip()).toHaveTextContent('build.toml has 3 errors on main');

    await pickAction('build', 'View');

    expect(navigator.navigate).toHaveBeenCalledWith(
      '/acme/projects/project-1/pipelines/pipeline-1',
      undefined,
    );
  });

  it('shows the source of each pipeline in a project of files, and warns that a file took a key', async () => {
    setUp(
      () =>
        Promise.resolve(
          page([
            {
              ...pipelines[0],
              origin: { ...EDITOR, key: 'nightly', keyTakenAt: '2026-11-24T10:00:00Z' },
            },
            { ...filePipelines[0], id: 'pipeline-3' },
          ]),
        ),
      { ...link, pipelineSource: 'file' },
    );
    await screen.findByText('nightly');

    expect(document.querySelector('[data-source="editor"]')).toHaveTextContent('Scylla');
    expect(document.querySelector('[data-source="file"]')).toHaveTextContent('From file');
    await userEvent.hover(screen.getByText('Key taken'));
    expect(await findTooltip()).toHaveTextContent(
      'A pipeline file took the key nightly. This pipeline still runs, but it sends no check to the repository. Rename it to free the key.',
    );
  });

  it('shows no source in a project of the editor', async () => {
    setUp(() => Promise.resolve(page(pipelines)), link);
    await screen.findByText('nightly');

    expect(document.querySelector('[data-source]')).toBeNull();
  });

  it.each([
    ['Edit', '/acme/projects/project-1/edit/pipeline-1'],
    ['View Jobs', '/acme/projects/project-1/pipelines/pipeline-1/jobs'],
    ['Triggers', '/acme/projects/project-1/pipelines/pipeline-1/triggers'],
  ])('opens the page of the item %s of the menu of a pipeline', async (item, path) => {
    setUp(() => Promise.resolve(page(pipelines)));
    await screen.findByText('nightly');

    await pickAction('nightly', item);

    expect(navigator.navigate).toHaveBeenCalledWith(path, undefined);
  });

  it('offers no jobs page to a reader of the pipelines who may not list the jobs', async () => {
    permissionsStore.setState({
      permissions: {
        scopes: [
          {
            scope: PermissionScope.PROJECT,
            scopeId: 'project-1',
            access: { kind: 'restricted', permissions: [Permission.LIST_PIPELINES_BY_PROJECT] },
          },
        ],
      },
    });
    setUp(() => Promise.resolve(page(pipelines)));
    await screen.findByText('nightly');

    // This person has no action at all on a row: neither Run nor the menu.
    const actions = document.querySelector('[data-tour="pipeline-actions"]') as HTMLElement;
    expect(within(actions).queryByRole('button')).not.toBeInTheDocument();
  });

  it('names the column of the actions for the screen readers only', async () => {
    setUp(() => Promise.resolve(page(pipelines)));
    await screen.findByText('nightly');

    const header = screen.getByRole('columnheader', { name: 'Actions' });
    expect(within(header).getByText('Actions')).toHaveClass('sr-only');
    expect(screen.getAllByRole('columnheader').at(-1)).toBe(header);
  });

  it('does not select a pipeline when the user opens its menu', async () => {
    setUp(() => Promise.resolve(page(pipelines)));
    await screen.findByText('nightly');

    await pickAction('nightly', 'Triggers');

    expect(selectionStore.getState().selectedIds.pipelines ?? []).toEqual([]);
  });

  it('opens the members and the secrets of the project from the header', async () => {
    setUp(() => Promise.resolve(page(pipelines)));
    await screen.findByText('nightly');

    await userEvent.click(screen.getByRole('button', { name: 'Members' }));
    await userEvent.click(screen.getByRole('button', { name: 'Secrets' }));

    expect(navigator.navigate).toHaveBeenCalledWith('/acme/projects/project-1/members', {});
    expect(navigator.navigate).toHaveBeenCalledWith('/acme/projects/project-1/secrets', {});
  });

  it('selects a pipeline when the user clicks its row', async () => {
    setUp(() => Promise.resolve(page(pipelines)));

    const name = await screen.findByText('release');
    await userEvent.click(name.closest('[data-part="data-table-row"]') as HTMLElement);

    expect(selectionStore.getState().selectedIds.pipelines).toEqual(['pipeline-2']);
  });

  it('opens the jobs of a pipeline without selecting it when the user clicks its name', async () => {
    setUp(() => Promise.resolve(page(pipelines)));

    await userEvent.click(await screen.findByRole('button', { name: 'release' }));

    expect(selectionStore.getState().selectedIds.pipelines ?? []).toEqual([]);
    expect(navigator.navigate).toHaveBeenCalledWith(
      '/acme/projects/project-1/pipelines/pipeline-2/jobs',
      undefined,
    );
  });
});

describe('the selection of the pipelines', () => {
  const select = async (name: string) =>
    userEvent.click(
      (await screen.findByText(name)).closest<HTMLElement>('[data-part="data-table-row"]')!,
    );
  const clear = () => screen.queryByRole('button', { name: 'Clear' });

  it('ends with the project: another project has nothing to delete', async () => {
    const list = vi
      .fn()
      .mockResolvedValueOnce(page(pipelines))
      .mockResolvedValue(page([{ ...pipelines[0], id: 'pipeline-9', projectId: 'project-2', name: 'other' }]));
    const first = setUp(list);
    await select('nightly');
    expect(clear()).toBeInTheDocument();
    first.unmount();

    render(DashboardPipelinePage, { projectId: 'project-2' });
    await screen.findByText('other');

    expect(clear()).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('ends with the page of the list, also on the way back', async () => {
    const many = Array.from({ length: 12 }, (_, index) => ({
      ...pipelines[0],
      id: `pipeline-${index}`,
      name: `build-${String(index).padStart(2, '0')}`,
    }));
    setUp(() => Promise.resolve(page(many)));
    await select('build-00');
    expect(selectionStore.getState().selectedIds.pipelines).toEqual(['pipeline-0']);

    await userEvent.click(screen.getByRole('button', { name: /next/i }));
    await waitFor(() => expect(screen.queryByText('build-00')).not.toBeInTheDocument());
    expect(selectionStore.getState().selectedIds.pipelines).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: /previous/i }));
    await screen.findByText('build-00');
    expect(selectionStore.getState().selectedIds.pipelines).toEqual([]);
  });
});

describe('the end of the list', () => {
  let clientHeight: { mockRestore: () => void };
  afterEach(() => clientHeight.mockRestore());

  /** The heights that the layout would give: the area that scrolls, and the table in it. */
  const sizes = (area: number, list: number) => {
    clientHeight = vi
      .spyOn(Element.prototype, 'clientHeight', 'get')
      .mockImplementation(function (this: Element) {
        const part = this.getAttribute('data-part');
        if (part === 'pipelines-area') return area;
        return part === 'pipelines-list' ? list : 0;
      });
  };
  const many = Array.from({ length: 7 }, (_, index) => ({
    ...pipelines[0],
    id: `pipeline-${index}`,
    name: `job-${index}`,
  }));

  it('opens the editor of a new pipeline when 64 px are free', async () => {
    sizes(500, 436);
    setUp(() => Promise.resolve(page(pipelines)));
    await expectAddRow('New pipeline');

    await userEvent.click(addRow()!);
    expect(navigator.navigate).toHaveBeenCalledWith('/acme/projects/project-1/create', undefined);
  });

  it('is not there when less is free: the list must not scroll for it', async () => {
    sizes(500, 437);
    setUp(() => Promise.resolve(page(pipelines)));
    expect(await screen.findByText('nightly')).toBeInTheDocument();
    expect(addRow()).toBeNull();
  });

  it('is on the last page only', async () => {
    // 500 px hold six rows of 82 px.
    sizes(500, 200);
    setUp(() => Promise.resolve(page(many)));
    expect(await screen.findByText('job-0')).toBeInTheDocument();
    expect(addRow()).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
    await expectAddRow('New pipeline');
  });

  it('is not there for a person who may not create a pipeline', async () => {
    sizes(500, 200);
    setUp(() => Promise.resolve(page(pipelines)));
    permissionsStore.setState({ permissions: { scopes: [] } });
    expect(await screen.findByText('nightly')).toBeInTheDocument();
    expect(addRow()).toBeNull();
  });
});
