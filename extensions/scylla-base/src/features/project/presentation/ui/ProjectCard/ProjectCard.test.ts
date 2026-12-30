import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import {
  findFloating,
  openContextMenu,
  render,
  withQueryClient,
  withRegistry,
  withWidgetInjections,
} from '@test/render.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { contextStore } from '@platform/context';
import { Permission, permissionsStore, PermissionScope } from '@platform/authz';
import { selectionStore } from '@scylla/ui/stores';
import type { ProjectEntity } from '@base/features/project/domain/entities/project.entity.ts';
import type {
  ProjectRepository,
} from '@base/features/project/domain/repository/project.repository.ts';
import { projectPoints } from '../../project.points.ts';
import ProjectCard from './ProjectCard.svelte';
import ProjectCardProbe from './ProjectCardProbe.fixture.svelte';

const toastSuccess = vi.hoisted(() => vi.fn());
vi.mock('svelte-sonner', () => ({ toast: { success: toastSuccess } }));

const project = (overrides: Partial<ProjectEntity> = {}): ProjectEntity => ({
  id: 'project-1',
  workspaceId: 'org-1',
  name: 'web',
  description: 'the web app',
  ...overrides,
});

let teardown: Array<() => void> = [];
let testNavigator: ReturnType<typeof installTestNavigator>;
let remove: ReturnType<typeof vi.fn>;

const renderCard = (entity: ProjectEntity = project(), batch?: string[]) => {
  remove = vi.fn().mockResolvedValue(undefined);
  const repository = {
    getByWorkspaceId: vi.fn(),
    create: vi.fn(),
    update: vi.fn().mockResolvedValue(entity),
    delete: remove,
  } as unknown as ProjectRepository;

  const cache = withQueryClient();
  const restoreRegistry = withRegistry({ project: { projectRepository: repository } });
  testNavigator = installTestNavigator({ pathname: '/acme/projects' });
  teardown = [cache.restore, restoreRegistry, testNavigator.restore];

  return render(ProjectCard, { project: entity, batch });
};

const openMenu = () => userEvent.click(screen.getByRole('button', { name: 'Menu of web' }));

beforeEach(() => {
  toastSuccess.mockClear();
  selectionStore.setState({ selectedIds: {} });
  contextStore.setState({
    workspace: { id: 'org-1', name: 'Acme', slug: null },
    project: { id: null, name: null },
  });
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
});

afterEach(() => teardown.forEach(restore => restore()));

describe('ProjectCard', () => {
  it('navigates to the project when clicked', async () => {
    renderCard();

    await userEvent.click(screen.getByText('web'));

    expect(testNavigator.navigate).toHaveBeenCalled();
  });

  it('shows the description', () => {
    renderCard(project({ description: 'a real one' }));
    expect(screen.getByText('a real one')).toBeInTheDocument();
  });

  it('shows an italic "No description" placeholder when there is none', () => {
    renderCard(project({ description: '' }));
    expect(screen.getByText('No description')).toBeInTheDocument();
  });

  it('has no menu without UPDATE_PROJECT and DELETE_PROJECT on this project', () => {
    permissionsStore.setState({ permissions: { scopes: [] } });
    renderCard();
    expect(screen.queryByRole('button', { name: 'Menu of web' })).toBeNull();
  });

  it('opens the edit dialog from its menu, without navigating', async () => {
    renderCard();

    await openMenu();
    await userEvent.click(await findFloating('menuitem', 'Edit project'));

    expect(testNavigator.navigate).not.toHaveBeenCalled();
    expect(
      await screen.findByText('Update the icon, the name, the description and the group of the project.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Icon' })).toBeInTheDocument();
  });

  it('does not let a member without UPDATE_PROJECT edit the project or its icon', async () => {
    permissionsStore.setState({
      permissions: {
        scopes: [
          {
            scope: PermissionScope.PROJECT,
            scopeId: 'project-1',
            access: { kind: 'restricted', permissions: [Permission.DELETE_PROJECT] },
          },
        ],
      },
    });
    renderCard();

    await openMenu();
    await findFloating('menuitem', 'Delete');

    expect(screen.queryByRole('menuitem', { name: 'Edit project' })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: 'Change the icon…' })).toBeNull();
  });

  it('deletes the project from its menu after a confirmation', async () => {
    renderCard();

    await openMenu();
    await userEvent.click(await findFloating('menuitem', 'Delete'));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Delete the project “web”?');
    expect(remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(remove).toHaveBeenCalledWith('project-1');
    expect(testNavigator.navigate).not.toHaveBeenCalled();
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('Project deleted'));
  });

  it('says that the project is deleted when its card is off the list before the end', async () => {
    const { unmount } = renderCard();
    let end = () => {};
    remove.mockReturnValue(new Promise<void>(resolve => (end = resolve)));

    await openMenu();
    await userEvent.click(await findFloating('menuitem', 'Delete'));
    await screen.findByRole('alertdialog');
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    unmount();
    end();

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('Project deleted'));
  });

  it('gives its zones the project and its batch, and a link of a zone does not open the project', async () => {
    teardown.push(
      withWidgetInjections({
        Probe: [
          projectPoints.cardBody.inject({
            component: () => Promise.resolve({ default: ProjectCardProbe }),
          }),
        ],
      }),
    );
    renderCard(project(), ['project-1', 'project-2']);

    const link = await screen.findByRole('link', {
      name: 'Pipelines of web, batch of project-1 and project-2',
    });
    link.addEventListener('click', event => event.preventDefault());
    await userEvent.click(link);

    expect(testNavigator.navigate).not.toHaveBeenCalled();
  });

  it('keeps the menu of the browser on a link of a zone, and opens its own on the rest of the card', async () => {
    teardown.push(
      withWidgetInjections({
        Probe: [
          projectPoints.cardBody.inject({
            component: () => Promise.resolve({ default: ProjectCardProbe }),
          }),
        ],
      }),
    );
    renderCard();

    expect(await fireEvent.contextMenu(await screen.findByRole('link', { name: /^Pipelines of web/ }))).toBe(true);
    expect(await fireEvent.contextMenu(screen.getByRole('link', { name: 'web' }))).toBe(true);
    expect(screen.queryByRole('menu', { hidden: true })).toBeNull();

    expect(await openContextMenu(screen.getByText('the web app'))).toEqual(['New pipeline', 'Change the icon…', 'Edit project', 'Delete']);
  });

  it('gives its name as a link to the project, which the keyboard opens', async () => {
    renderCard(project({ id: 'project-9' }));
    const link = screen.getByRole('link', { name: 'web' });
    expect(link).toHaveAttribute('href', '/acme/projects/project-9');

    link.focus();
    await userEvent.keyboard('{Enter}');

    expect(testNavigator.navigate).toHaveBeenCalledTimes(1);
    expect(contextStore.getState().project.id).toBe('project-9');
  });

  it('checking the selection checkbox toggles selection without navigating', async () => {
    renderCard(project({ id: 'project-9' }));

    await userEvent.click(screen.getByRole('checkbox'));

    expect(testNavigator.navigate).not.toHaveBeenCalled();
    expect(selectionStore.getState().selectedIds.projects).toContain('project-9');
  });
});

describe('"New pipeline" in the menus of the card', () => {
  it('comes first, and opens the editor of this project', async () => {
    renderCard();

    await openMenu();
    const item = await findFloating('menuitem', 'New pipeline');
    expect(item.parentElement?.querySelector('[role="menuitem"]')).toBe(item);
    await userEvent.click(item);

    expect(testNavigator.navigate).toHaveBeenCalledWith('/acme/projects/project-1/create', undefined);
    expect(contextStore.getState().project.id).toBe('project-1');
  });

  it('is there for a person who may create a pipeline in this project, and only there', async () => {
    const allow = (projectId: string) =>
      permissionsStore.setState({
        permissions: {
          scopes: [
            {
              scope: PermissionScope.PROJECT,
              scopeId: projectId,
              access: { kind: 'restricted', permissions: [Permission.CREATE_PIPELINE] },
            },
          ],
        },
      });
    allow('project-2');
    const { unmount } = renderCard();
    expect(screen.queryByRole('button', { name: 'Menu of web' })).toBeNull();
    unmount();

    allow('project-1');
    renderCard();
    await openMenu();
    expect(await findFloating('menuitem', 'New pipeline')).toBeInTheDocument();
  });
});
