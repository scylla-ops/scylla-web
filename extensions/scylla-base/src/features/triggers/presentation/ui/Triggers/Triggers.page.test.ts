import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { cardLayoutWidthOf } from '@scylla/ui';
import { getQueryClient } from '@scylla/core-sdk';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { selectionStore } from '@scylla/ui/stores';
import { addRow, expectAddRow } from '@test/add-row.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { entersWith, sizeListSkeletons, skeletonCardHeights } from '@test/layout.ts';
import { findFloating, render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type {
  TriggersRepository,
} from '@base/features/triggers/domain/repository/triggers.repository.ts';
import type { TriggerEntity } from '@base/features/triggers/domain/entities/trigger.entity.ts';
import TriggersPage from './Triggers.page.svelte';
import {
  TRIGGER_CARDS_BELOW_PX,
  triggerColumns,
  type TriggerCells,
} from '../triggers-table/triggers-table.columns.ts';

const trigger = (overrides: Partial<TriggerEntity> = {}): TriggerEntity => ({
  id: 'trigger-1',
  pipelineId: 'pipeline-1',
  name: 'nightly',
  source: { kind: 'cron', expression: '0 9 * * *' },
  inputs: [],
  enabled: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  fromFile: false,
  ...overrides,
});

let listByPipelineId: ReturnType<typeof vi.fn>;
let getByProject: ReturnType<typeof vi.fn>;
let getWithLayout: ReturnType<typeof vi.fn>;
let deleteById: ReturnType<typeof vi.fn>;

const withOrigin = (source: 'editor' | 'file') => ({
  pipeline: { id: 'pipeline-1', name: 'build', nodes: [] },
  layout: null,
  origin: {
    source,
    filePath: source === 'file' ? '.scylla/pipelines/build.toml' : '',
    fileErrorCount: 0,
  },
});

let navigator: ReturnType<typeof installTestNavigator>;
let cache: ReturnType<typeof withQueryClient>;
let restoreRegistry: () => void;

const props = { pipelineId: 'pipeline-1', projectId: 'project-1' };

beforeEach(() => {
  listByPipelineId = vi.fn().mockResolvedValue([trigger()]);
  getByProject = vi.fn().mockResolvedValue(null);
  getWithLayout = vi.fn().mockResolvedValue(withOrigin('editor'));
  deleteById = vi.fn().mockResolvedValue(undefined);
  navigator = installTestNavigator({
    pathname: '/acme/projects/project-1/pipelines/pipeline-1/triggers',
  });

  cache = withQueryClient();
  restoreRegistry = withRegistry({
    triggers: {
      triggersRepository: {
        listByPipelineId,
        create: vi.fn(),
        update: vi.fn(),
        deleteById,
        setEnabled: vi.fn(),
        fireNow: vi.fn(),
        getById: vi.fn(),
      } as unknown as TriggersRepository,
    },
    integrations: { repositoryLinkRepository: { getByProject } },
    pipeline: { pipelineRepository: { getWithLayout } },
  });

  contextStore.setState({
    workspace: { id: 'org-1', name: 'Acme', slug: null },
    project: { id: 'project-1', name: 'Web' },
    pipeline: { id: 'pipeline-1', name: 'build' },
  });
  selectionStore.setState({ selectedIds: {} });
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
});

afterEach(() => {
  navigator.restore();
  cache.restore();
  restoreRegistry();
  permissionsStore.setState({ permissions: null });
});

/** Opens the menu of the row, then picks an item. */
const pickAction = async (item: string) => {
  await userEvent.click(screen.getByRole('button', { name: 'Actions for nightly' }));
  await userEvent.click(await findFloating('menuitem', item));
};

describe('TriggersPage', () => {
  it("lists the pipeline's triggers", async () => {
    render(TriggersPage, props);

    expect(await screen.findByText('nightly')).toBeInTheDocument();
    expect(listByPipelineId).toHaveBeenCalledWith('pipeline-1');
  });

  it('grows with its table, so the last row scrolls above a floating button at the bottom right', async () => {
    render(TriggersPage, props);

    await screen.findByText('nightly');

    expect(document.querySelector('[data-tour="triggers"]')).toHaveClass('shrink-0', 'pb-20');
  });

  it('keeps the tile in 32 px and the copy button of the id in the 16 px of its line, in a row', async () => {
    render(TriggersPage, props);

    const row = (await screen.findByText('nightly')).closest('tr') as HTMLElement;
    expect(row).toHaveClass('min-h-14');
    expect(row.querySelector('[data-part="trigger-tile"]')).toHaveClass('size-8');
    expect(within(row).getByRole('button', { name: 'Copy' })).toHaveClass(
      'in-[tr]:-my-1',
      'in-[tr]:size-6',
    );
  });

  it('opens the jobs of the pipeline after a fire', async () => {
    render(TriggersPage, props);
    await screen.findByText('nightly');

    await userEvent.click(screen.getByRole('button', { name: 'Fire nightly now' }));

    await vi.waitFor(() =>
      expect(navigator.navigate).toHaveBeenCalledWith(
        '/acme/projects/project-1/pipelines/pipeline-1/jobs',
        undefined,
      ),
    );
  });

  it('stays on the triggers after a fire when the user may not list the jobs', async () => {
    const fireNow = vi.fn().mockResolvedValue('job-1');
    restoreRegistry();
    restoreRegistry = withRegistry({
      triggers: {
        triggersRepository: { listByPipelineId, fireNow } as unknown as TriggersRepository,
      },
      integrations: { repositoryLinkRepository: { getByProject } },
      pipeline: { pipelineRepository: { getWithLayout } },
    });
    permissionsStore.setState({
      permissions: {
        scopes: [
          {
            scope: PermissionScope.SYSTEM,
            scopeId: '',
            access: { kind: 'restricted', permissions: [Permission.MANAGE_TRIGGERS] },
          },
        ],
      },
    });
    render(TriggersPage, props);
    await screen.findByText('nightly');

    await userEvent.click(screen.getByRole('button', { name: 'Fire nightly now' }));

    await vi.waitFor(() => expect(fireNow).toHaveBeenCalledWith('trigger-1'));
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Fire nightly now' })).not.toHaveAttribute('aria-busy'),
    );
    expect(navigator.navigate).not.toHaveBeenCalled();
  });

  it('summarises the triggers above the table', async () => {
    render(TriggersPage, props);

    expect(await screen.findByText('1/1')).toBeInTheDocument();
  });

  it('explains an empty pipeline instead of showing a bare table', async () => {
    listByPipelineId.mockResolvedValue([]);
    render(TriggersPage, props);

    expect(await screen.findByText('No triggers yet')).toBeInTheDocument();
    expect(screen.queryByText('0/0')).not.toBeInTheDocument();
  });

  it('offers "New trigger" in the empty list, for the pipeline of the page', async () => {
    listByPipelineId.mockResolvedValue([]);
    render(TriggersPage, props);
    const empty = (await screen.findByText('No triggers yet')).closest('[data-slot="empty-state"]');

    await userEvent.click(within(empty as HTMLElement).getByRole('button', { name: 'New trigger' }));

    expect(navigator.navigate).toHaveBeenCalledWith(
      '/acme/projects/project-1/pipelines/pipeline-1/triggers/new',
      undefined,
    );
  });

  it('shows no "New trigger" in the empty list to a person who may not manage the triggers', async () => {
    listByPipelineId.mockResolvedValue([]);
    permissionsStore.setState({
      permissions: {
        scopes: [
          {
            scope: PermissionScope.PROJECT,
            scopeId: 'project-1',
            access: { kind: 'restricted', permissions: [Permission.READ_PIPELINE] },
          },
        ],
      },
    });
    render(TriggersPage, props);
    const empty = (await screen.findByText('No triggers yet')).closest('[data-slot="empty-state"]');

    expect(within(empty as HTMLElement).queryByRole('button')).not.toBeInTheDocument();
  });

  it('refuses to render without the route parameters it needs', () => {
    render(TriggersPage, {});

    expect(screen.getByText('Pipeline ID is missing')).toBeInTheDocument();
    expect(listByPipelineId).not.toHaveBeenCalled();
  });

  it("surfaces the backend's own message when the list fails", async () => {
    const error = new ScyllaError('nope', { code: 'PERMISSION_DENIED' });
    listByPipelineId.mockRejectedValue(error);
    render(TriggersPage, props);

    expect(await screen.findByText(error.userMessage())).toBeInTheDocument();
    // The header stays above the error, as in the other states.
    expect(screen.getByRole('heading', { level: 1, name: 'Triggers' })).toBeInTheDocument();
  });

  it('keeps the list when a refresh fails', async () => {
    render(TriggersPage, props);
    await screen.findByText('nightly');
    listByPipelineId.mockRejectedValue(new ScyllaError('nope', { code: 'INTERNAL' }));

    await getQueryClient().refetchQueries();

    expect(listByPipelineId).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('nightly')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('1');
  });

  it('shows the header with no count and the rows of the table at their height while the list loads', () => {
    listByPipelineId.mockReturnValue(new Promise(() => {}));
    render(TriggersPage, props);

    expect(screen.getByRole('heading', { level: 1, name: 'Triggers' })).toBeInTheDocument();
    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    expect(skeleton).toHaveAttribute('data-variant', 'table');
    const rows = skeleton.querySelectorAll<HTMLElement>('[data-part="list-skeleton-row"]');
    expect(rows).toHaveLength(5);
    expect(rows[0]?.style.height).toBe('56px');
    // The three cards of the overview come above the table: they wait in their place.
    const overview = document.querySelector('[data-part="triggers-overview-skeleton"]');
    expect(overview).toHaveClass('grid-cols-3', '@max-[40rem]:hidden');
    expect(overview?.children).toHaveLength(3);
  });

  it('shows skeleton cards of the height of the real ones, below the width where the table is cards', () => {
    listByPipelineId.mockReturnValue(new Promise(() => {}));
    const limit = cardLayoutWidthOf(triggerColumns({} as TriggerCells));
    expect(TRIGGER_CARDS_BELOW_PX).toBe(limit);

    sizeListSkeletons(limit - 1);
    render(TriggersPage, props);
    expect(skeletonCardHeights()).toEqual(Array(5).fill('150px'));
    cleanup();

    sizeListSkeletons(limit);
    render(TriggersPage, props);
    expect(skeletonCardHeights()).toEqual([]);
  });

  it.each([
    ['the list', [trigger()], 'nightly'],
    ['the empty state', [], 'No triggers yet'],
  ])('fades in %s when it replaces the skeleton', async (_, answer, text) => {
    let arrive = (_list: TriggerEntity[]) => {};
    listByPipelineId.mockReturnValue(new Promise(resolve => (arrive = resolve)));
    render(TriggersPage, props);
    vi.mocked(Element.prototype.animate).mockClear();

    arrive(answer);

    expect(entersWith(await screen.findByText(text))).toBe(true);
  });

  it('opens the editor page to create a trigger', async () => {
    render(TriggersPage, props);
    await screen.findByText('nightly');

    await userEvent.click(screen.getAllByRole('button', { name: 'New trigger' })[0]);

    expect(navigator.navigate).toHaveBeenCalledWith(
      '/acme/projects/project-1/pipelines/pipeline-1/triggers/new',
      undefined,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens the editor page of a trigger from its edit action', async () => {
    render(TriggersPage, props);
    await screen.findByText('nightly');

    await pickAction('Edit');

    expect(navigator.navigate).toHaveBeenCalledWith(
      '/acme/projects/project-1/pipelines/pipeline-1/triggers/trigger-1/edit',
      undefined,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('deletes a trigger from its row after a confirm whose action says Delete', async () => {
    render(TriggersPage, props);
    await screen.findByText('nightly');

    await pickAction('Delete');
    const dialog = await screen.findByRole('alertdialog');
    expect(deleteById).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await vi.waitFor(() => expect(deleteById).toHaveBeenCalledWith('trigger-1'));
  });

  it('sums up a Git trigger as its kind and its rules, under the fixed rules of the forks', async () => {
    getByProject.mockResolvedValue({ projectId: 'project-1', provider: 'gitlab' });
    listByPipelineId.mockResolvedValue([
      trigger({
        name: 'mr-into-main',
        source: { kind: 'pullRequest', branches: ['main'], events: [], drafts: false },
      }),
    ]);
    render(TriggersPage, props);

    expect(await screen.findByText('into main · drafts skipped')).toBeInTheDocument();
    expect(await screen.findByText('Merge request')).toBeInTheDocument();
    expect(
      screen.getByText(/^One run per commit: a push and a merge request/),
    ).toBeInTheDocument();
  });

  it('shows no fixed rules of the forks with no Git trigger', async () => {
    render(TriggersPage, props);
    await screen.findByText('nightly');

    expect(screen.queryByText(/wait for approval/)).not.toBeInTheDocument();
  });

  describe('the Git events of a Scylla pipeline in a project of files', () => {
    const push = trigger({
      name: 'on-push',
      source: { kind: 'push', branches: ['main'], excludeBranches: [], skipCi: true },
    });
    const allowedAt = (at: string) => ({
      ...withOrigin('editor'),
      origin: { ...withOrigin('editor').origin, gitEventsAllowedAt: at },
    });
    let setGitEvents: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      getByProject.mockResolvedValue({
        projectId: 'project-1',
        provider: 'github',
        pipelineSource: 'file',
      });
      listByPipelineId.mockResolvedValue([push]);
      setGitEvents = vi.fn().mockResolvedValue(allowedAt('2026-11-25T10:00:00Z').origin);
      restoreRegistry();
      restoreRegistry = withRegistry({
        triggers: {
          triggersRepository: {
            listByPipelineId,
            setEnabled: vi.fn(),
            fireNow: vi.fn(),
          } as unknown as TriggersRepository,
        },
        integrations: { repositoryLinkRepository: { getByProject } },
        pipeline: { pipelineRepository: { getWithLayout, setGitEvents } },
      });
    });

    it('says that a Git trigger starts no run, and lets an admin allow it after a warning', async () => {
      render(TriggersPage, props);

      const note = await screen.findByRole('note');
      expect(note).toHaveTextContent(
        'The push, pull request and tag triggers of this Scylla pipeline start no run: in a project of files, a workspace admin must allow them first.',
      );
      await userEvent.click(within(note).getByRole('button', { name: 'Allow Git events' }));
      const dialog = await screen.findByRole('alertdialog');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Allow Git events' }));

      expect(setGitEvents).toHaveBeenCalledWith('pipeline-1', true);
      expect(await screen.findByText('Git events allowed by an admin')).toBeInTheDocument();
    });

    it('lets an admin revoke the opt-in, after a confirm', async () => {
      getWithLayout.mockResolvedValue(allowedAt('2026-11-24T10:00:00Z'));
      setGitEvents.mockResolvedValue(withOrigin('editor').origin);
      render(TriggersPage, props);

      await userEvent.click(await screen.findByRole('button', { name: 'Revoke' }));
      const dialog = await screen.findByRole('alertdialog');
      expect(within(dialog).getByText('Stop the Git events of this pipeline?')).toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Revoke' }));

      expect(setGitEvents).toHaveBeenCalledWith('pipeline-1', false);
      expect(
        await within(await screen.findByRole('note')).findByRole('button', {
          name: 'Allow Git events',
        }),
      ).toBeInTheDocument();
    });

    it('keeps the opt-in inert for a member, and says who can give it', async () => {
      permissionsStore.setState({
        permissions: {
          scopes: [
            {
              scope: PermissionScope.SYSTEM,
              scopeId: '',
              access: {
                kind: 'restricted',
                permissions: [
                  Permission.READ_PIPELINE,
                  Permission.READ_REPOSITORY_LINK,
                  Permission.MANAGE_TRIGGERS,
                ],
              },
            },
          ],
        },
      });
      render(TriggersPage, props);

      const allow = await within(await screen.findByRole('note')).findByRole('button', {
        name: 'Allow Git events',
      });
      expect(allow).toHaveAttribute('aria-disabled', 'true');
      expect(allow).toHaveAccessibleDescription('Only a workspace admin can allow the Git events.');
    });

    it('shows no note for a pipeline with no Git trigger and no opt-in', async () => {
      listByPipelineId.mockResolvedValue([trigger()]);
      render(TriggersPage, props);
      await screen.findByText('nightly');

      expect(screen.queryByRole('note')).not.toBeInTheDocument();
    });
  });

  it('shows a trigger of a pipeline file as read only: no action, a switch that does not move', async () => {
    getWithLayout.mockResolvedValue(withOrigin('file'));
    listByPipelineId.mockResolvedValue([
      trigger({
        id: 'file-push',
        name: 'on.push',
        fromFile: true,
        source: { kind: 'push', branches: ['main'], excludeBranches: [], skipCi: true },
      }),
    ]);
    render(TriggersPage, props);

    expect(
      await screen.findByText('Defined in .scylla/pipelines/build.toml'),
    ).toBeInTheDocument();
    expect(screen.getByText('main')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Enable on.push' })).toBeDisabled();
  });
});

describe('the selection of the triggers', () => {
  it('ends with the pipeline: another pipeline has nothing to delete', async () => {
    const first = render(TriggersPage, props);
    await userEvent.click(
      (await screen.findByText('nightly')).closest<HTMLElement>('[data-part="data-table-row"]')!,
    );
    expect(screen.getByRole('button', { name: 'Clear' })).toBeInTheDocument();
    first.unmount();

    listByPipelineId.mockResolvedValue([
      trigger({ id: 'trigger-9', pipelineId: 'pipeline-2', name: 'weekly' }),
    ]);
    render(TriggersPage, { ...props, pipelineId: 'pipeline-2' });
    await screen.findByText('weekly');

    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });
});

describe('the end of the list', () => {
  it('opens the form of a new trigger of the pipeline', async () => {
    render(TriggersPage, props);
    await expectAddRow('New trigger');

    await userEvent.click(addRow()!);

    expect(navigator.navigate).toHaveBeenCalledWith(
      '/acme/projects/project-1/pipelines/pipeline-1/triggers/new',
      undefined,
    );
  });

  it('is not there for a person who may not manage the triggers', async () => {
    permissionsStore.setState({ permissions: { scopes: [] } });
    render(TriggersPage, props);

    expect(await screen.findByText('nightly')).toBeInTheDocument();
    expect(addRow()).toBeNull();
  });
});
