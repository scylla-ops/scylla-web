import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { findFloating, render, withQueryClient, withRegistry } from '@test/render.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { openFormAt } from '@scylla/core-sdk';
import { selectionStore } from '@scylla/ui/stores';
import { contextStore } from '@platform/context';
import { permissionsStore, PermissionScope } from '@platform/authz';
import type { ProjectEntity } from '@base/features/project/domain/entities/project.entity.ts';
import type { ProjectGroupRepository } from '@base/features/project/domain/repository/project-group.repository.ts';
import type { ProjectRepository } from '@base/features/project/domain/repository/project.repository.ts';
import type {
  ProjectSearch,
  ProjectSearchResult,
} from '@base/features/project/domain/structs/project-search.struct.ts';
import ProjectList from '../ProjectList.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const project = (name: string): ProjectEntity => ({
  id: `id-${name}`,
  workspaceId: 'org-1',
  name,
  description: '',
});

/** 43 projects: "web", "cloud-web", then "p-02" to "p-42". */
const ALL = [
  project('web'),
  project('cloud-web'),
  ...Array.from({ length: 41 }, (_, index) => project(`p-${String(index + 2).padStart(2, '0')}`)),
];

let teardown: Array<() => void> = [];
let search: ReturnType<typeof vi.fn<(input: ProjectSearch) => Promise<ProjectSearchResult>>>;
let navigator: ReturnType<typeof installTestNavigator>;
let groups: {
  list: ReturnType<typeof vi.fn<ProjectGroupRepository['list']>>;
  move: ReturnType<typeof vi.fn<ProjectGroupRepository['move']>>;
};

beforeEach(() => {
  contextStore.setState({
    workspace: { id: 'org-1', name: 'Acme', slug: null },
    project: { id: null, name: null },
  });
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
  search = vi.fn(({ query, limit }: ProjectSearch) => {
    const found = ALL.filter(item => item.name.includes(query));
    return Promise.resolve({
      items: found.slice(0, limit),
      counts: query
        ? { total: found.length, failed: 1, running: 0, pending: 0, pipelines: 3 }
        : { total: found.length, failed: 2, running: 1, pending: 4, pipelines: 63 },
      hasMore: found.length > limit,
    });
  });
  const repository = { search } as unknown as ProjectRepository;
  groups = {
    list: vi.fn(() => Promise.resolve([])),
    move: vi.fn(({ id }) => Promise.resolve(project(id.replace('id-', '')))),
  };
  const groupRepository = groups as unknown as ProjectGroupRepository;
  const cache = withQueryClient();
  navigator = installTestNavigator({ pathname: '/acme/projects' });
  teardown = [
    cache.restore,
    withRegistry({
      project: { projectRepository: repository, projectGroupRepository: groupRepository },
    }),
    navigator.restore,
  ];
});

afterEach(() => {
  teardown.forEach(restore => restore());
  localStorage.clear();
});

const cards = () => document.querySelectorAll('[data-tour="project-card"]');

describe('ProjectList', () => {
  it('counts the workspace in its header, shows six cards, then twelve more', async () => {
    render(ProjectList, { workspaceId: 'org-1' });

    expect(await screen.findByText('63 pipelines · 2 failing · 1 running · 4 pending')).toBeInTheDocument();
    expect(await screen.findByText('6 of 43 projects')).toBeInTheDocument();
    expect(cards()).toHaveLength(6);
    expect(search).toHaveBeenCalledWith(
      expect.objectContaining({ workspaceId: 'org-1', query: '', order: 'position', limit: 6 }),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Show 12 more' }));

    expect(await screen.findByText('18 of 43 projects')).toBeInTheDocument();
    expect(cards()).toHaveLength(18);
    expect(search).toHaveBeenLastCalledWith(expect.objectContaining({ limit: 18 }));
  });

  it('shows the form of two sections and keeps the room of the counts while the projects load', async () => {
    let resolve = (_: never[]) => {};
    groups.list.mockReturnValue(new Promise<never[]>(done => (resolve = done)));
    render(ProjectList, { workspaceId: 'org-1' });

    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    // Two sections, each with the bar of its header and one row of cards.
    expect(skeleton.children).toHaveLength(2);
    for (const section of skeleton.children) {
      expect(section.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(1 + 3);
    }
    const chips = document.querySelectorAll('[data-part="segmented-count"]');
    expect(chips).toHaveLength(4);

    resolve([]);
    expect(await screen.findByText('6 of 43 projects')).toBeInTheDocument();
    expect(skeleton).not.toBeInTheDocument();
    expect(document.querySelectorAll('[data-part="segmented-count"]')).toHaveLength(4);
  });

  it('searches after a pause with the text in the URL, and clears the search', async () => {
    render(ProjectList, { workspaceId: 'org-1' });
    await screen.findByText('6 of 43 projects');

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search the projects' }), 'web');

    expect(
      await screen.findByText('2 results for “web” · names, descriptions, repositories and pipelines'),
    ).toBeInTheDocument();
    expect(search).toHaveBeenCalledWith(expect.objectContaining({ query: 'web', limit: 6 }));
    expect(search).not.toHaveBeenCalledWith(expect.objectContaining({ query: 'we' }));
    expect(navigator.navigate).toHaveBeenLastCalledWith('/acme/projects?q=web', { replace: true });
    // The header still counts the whole workspace.
    expect(screen.getByText('63 pipelines · 2 failing · 1 running · 4 pending')).toBeInTheDocument();
    expect(cards()).toHaveLength(2);

    const results = document.querySelector<HTMLElement>('[data-part="project-results"]')!;
    await userEvent.click(within(results).getByRole('button', { name: 'Clear search' }));

    expect(navigator.navigate).toHaveBeenLastCalledWith('/acme/projects', { replace: true });
    expect(await screen.findByText('6 of 43 projects')).toBeInTheDocument();
    // The focus goes back to the field, for the next search.
    expect(screen.getByRole('searchbox', { name: 'Search the projects' })).toHaveFocus();
  });

  it('clears the search with the button of the field, and the focus stays in the field', async () => {
    render(ProjectList, { workspaceId: 'org-1' });
    await screen.findByText('6 of 43 projects');
    const field = screen.getByRole('searchbox', { name: 'Search the projects' });
    await userEvent.type(field, 'web');
    await screen.findByText('2 results for “web” · names, descriptions, repositories and pipelines');

    const box = field.closest<HTMLElement>('[data-slot="search-field"]')!;
    await userEvent.click(within(box).getByRole('button', { name: 'Clear search' }));

    expect(field).toHaveValue('');
    expect(field).toHaveFocus();
    expect(navigator.navigate).toHaveBeenLastCalledWith('/acme/projects', { replace: true });
  });

  it('puts the focus in the search on "/", and Escape clears it', async () => {
    render(ProjectList, { workspaceId: 'org-1' });
    await screen.findByText('6 of 43 projects');
    const field = screen.getByRole('searchbox', { name: 'Search the projects' });

    await userEvent.keyboard('/');
    expect(field).toHaveFocus();
    await userEvent.keyboard('cloud{Escape}');

    expect(field).toHaveValue('');
    expect(field).toHaveFocus();
  });

  it('filters by health and sorts, with both in the URL', async () => {
    render(ProjectList, { workspaceId: 'org-1' });
    await screen.findByText('6 of 43 projects');

    await userEvent.click(screen.getByText('Failing'));

    expect(navigator.navigate).toHaveBeenLastCalledWith('/acme/projects?health=failed', {
      replace: true,
    });
    await waitFor(() =>
      expect(search).toHaveBeenLastCalledWith(expect.objectContaining({ health: 'failed' })),
    );

    await userEvent.click(screen.getByRole('combobox', { name: 'Sort the projects' }));
    await userEvent.click(await findFloating('option', 'Last job'));

    expect(navigator.navigate).toHaveBeenLastCalledWith(
      '/acme/projects?health=failed&sort=last-job',
      { replace: true },
    );
    await waitFor(() =>
      expect(search).toHaveBeenLastCalledWith(
        expect.objectContaining({ health: 'failed', order: 'last-job' }),
      ),
    );
    expect(screen.getByRole('combobox', { name: 'Sort the projects' })).toHaveTextContent(
      'Sort: last job',
    );
  });

  it('keeps the load error of the page on screen while "Try again" runs, then shows the cards', async () => {
    groups.list.mockRejectedValueOnce(new Error('down'));
    render(ProjectList, { workspaceId: 'org-1' });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('data-size', 'default');
    let answer!: (value: []) => void;
    groups.list.mockReturnValueOnce(new Promise(resolve => (answer = resolve)));

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('alert')).toBe(alert);
    expect(within(alert).getByRole('button', { name: 'Try again' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    answer([]);
    await waitFor(() => expect(cards().length).toBeGreaterThan(0));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    ['the sections', ''],
    ['a search', '?q=web'],
  ])('shows the counts of the header after a good "Try again" of %s', async (_, params) => {
    teardown.push(installTestNavigator({ pathname: '/acme/projects', search: params }).restore);
    const found = search.getMockImplementation()!;
    search.mockRejectedValue(new Error('down'));
    groups.list.mockRejectedValue(new Error('down'));
    render(ProjectList, { workspaceId: 'org-1' });
    const alert = await screen.findByRole('alert');
    const line = '63 pipelines · 2 failing · 1 running · 4 pending';
    expect(screen.queryByText(line)).not.toBeInTheDocument();

    search.mockImplementation(found);
    groups.list.mockResolvedValue([]);
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText(line)).toBeInTheDocument();
  });

  it('does not read the counts of the header again when they are there', async () => {
    teardown.push(installTestNavigator({ pathname: '/acme/projects', search: '?q=web' }).restore);
    const found = search.getMockImplementation()!;
    search.mockImplementation(input =>
      input.query ? Promise.reject(new Error('down')) : found(input),
    );
    render(ProjectList, { workspaceId: 'org-1' });
    const alert = await screen.findByRole('alert');
    const countReads = () => search.mock.calls.filter(([input]) => input.limit === 1).length;
    expect(countReads()).toBe(1);

    search.mockImplementation(found);
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(cards()).toHaveLength(2));

    expect(countReads()).toBe(1);
  });

  it('shows the full error state for a search that fails, as for the sections, and keeps it while "Try again" runs', async () => {
    teardown.push(installTestNavigator({ pathname: '/acme/projects', search: '?q=web' }).restore);
    const found = search.getMockImplementation()!;
    search.mockImplementation(input =>
      input.query ? Promise.reject(new Error('down')) : found(input),
    );
    render(ProjectList, { workspaceId: 'org-1' });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('data-size', 'default');
    let answer!: () => void;
    search.mockImplementation(input =>
      input.query ? new Promise(resolve => (answer = () => resolve(found(input)))) : found(input),
    );

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('alert')).toBe(alert);
    expect(within(alert).getByRole('button', { name: 'Try again' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    answer();
    await waitFor(() => expect(cards()).toHaveLength(2));
  });

  it('says that no project matches a search, with a way to clear it', async () => {
    teardown.push(installTestNavigator({ pathname: '/acme/projects', search: '?q=terraform' }).restore);
    render(ProjectList, { workspaceId: 'org-1' });

    expect(await screen.findByText('No project found')).toBeInTheDocument();
    expect(
      screen.getByText(
        'No project matches “terraform”. The search reads the name, the description, the repository and the pipeline names.',
      ),
    ).toBeInTheDocument();
    expect(cards()).toHaveLength(0);

    const empty = document.querySelector<HTMLElement>('[data-part="project-empty"]')!;
    await userEvent.click(within(empty).getByRole('button', { name: 'Clear search' }));
    expect(screen.getByRole('searchbox', { name: 'Search the projects' })).toHaveFocus();
  });

  it('grows with its cards, so "Show more" scrolls above a floating button at the bottom right', async () => {
    render(ProjectList, { workspaceId: 'org-1' });

    const more = await screen.findByRole('button', { name: 'Show 12 more' });
    const page = document.querySelector('[data-tour="projects"]');
    expect(page).toContainElement(more);
    expect(page).toHaveClass('min-h-full', 'shrink-0', 'pb-20');
    expect(page).not.toHaveClass('h-full');
  });
});

describe('the selection of the projects', () => {
  const select = async (id: string) => {
    const card = await waitFor(() => {
      const found = document.querySelector<HTMLElement>(`[data-project-id="${id}"]`);
      expect(found).not.toBeNull();
      return found!;
    });
    await userEvent.click(within(card).getByRole('checkbox', { name: /^Select / }));
  };
  const selected = () => selectionStore.getState().selectedIds.projects ?? [];
  const clear = () => screen.queryByRole('button', { name: 'Clear' });

  beforeEach(() => selectionStore.setState({ selectedIds: {} }));

  it('ends with the workspace: another workspace has nothing to delete', async () => {
    const first = render(ProjectList, { workspaceId: 'org-1' });
    await select('id-web');
    expect(clear()).toBeInTheDocument();
    first.unmount();

    search.mockResolvedValue({
      items: [{ ...project('other'), workspaceId: 'org-2' }],
      counts: { total: 1, failed: 0, running: 0, pending: 0, pipelines: 0 },
      hasMore: false,
    });
    render(ProjectList, { workspaceId: 'org-2' });
    await waitFor(() =>
      expect(document.querySelector('[data-project-id="id-other"]')).toBeInTheDocument(),
    );

    expect(clear()).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('loses the project that a search hides, also when the search is cleared', async () => {
    render(ProjectList, { workspaceId: 'org-1' });
    await select('id-p-02');
    expect(selected()).toEqual(['id-p-02']);

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search the projects' }), 'web');
    await waitFor(() => expect(cards()).toHaveLength(2));
    expect(selected()).toEqual([]);

    await userEvent.clear(screen.getByRole('searchbox', { name: 'Search the projects' }));
    await screen.findByText('6 of 43 projects');
    expect(selected()).toEqual([]);
  });

  it('loses the project that a health filter hides', async () => {
    const read = search.getMockImplementation()!;
    search.mockImplementation(async input => {
      const result = await read(input);
      return input.health === 'failed' ? { ...result, items: [project('cloud-web')] } : result;
    });
    render(ProjectList, { workspaceId: 'org-1' });
    await select('id-web');

    await userEvent.click(screen.getByText('Failing'));

    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(selected()).toEqual([]);
  });
});

describe('`?newGroup`, from the search bar', () => {
  const openFrom = () => {
    navigator.restore();
    navigator = installTestNavigator({ pathname: '/acme/projects', search: '?newGroup' });
    teardown.push(navigator.restore);
    render(ProjectList, { workspaceId: 'org-1' });
  };

  it('opens the row of a new group, and takes the parameter away', async () => {
    permissionsStore.setState({
      permissions: {
        scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
      },
    });
    openFrom();

    expect(await screen.findByRole('textbox', { name: 'Group name' })).toBeInTheDocument();
    expect(navigator.navigate).toHaveBeenCalledWith('/acme/projects', { replace: true });
  });

  it('clears the search of the page: the row of a new group is in the sections', async () => {
    render(ProjectList, { workspaceId: 'org-1' });
    const field = await screen.findByRole('searchbox');
    await userEvent.type(field, 'web');
    await waitFor(() => expect(cards()).toHaveLength(2));

    openFormAt('/acme/projects?newGroup');

    expect(await screen.findByRole('textbox', { name: 'Group name' })).toBeInTheDocument();
    expect(field).toHaveValue('');
  });

  it('opens nothing for a person who may not change the groups', async () => {
    permissionsStore.setState({ permissions: { scopes: [] } });
    openFrom();

    await waitFor(() => expect(navigator.navigate).toHaveBeenCalled());
    expect(screen.queryByRole('textbox', { name: 'Group name' })).not.toBeInTheDocument();
  });
});
