import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { toast } from 'svelte-sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdsLeave } from '@scylla/core-sdk';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { formActions } from '@test/form-actions.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { findFloating, render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { RoleEntity } from '../../../domain/entities/role.entity.ts';
import type { CatalogArea } from '../../../domain/structs/catalog.struct.ts';
import RoleEditor from './RoleEditor.svelte';

vi.mock('svelte-sonner', () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));

const areas: CatalogArea[] = [
  {
    id: 'workspace',
    level: 'workspace',
    machine: false,
    permissions: [
      { id: 'workspace.view', action: 'view', dependsOn: [], implicit: true },
      { id: 'workspace.edit', action: 'edit', dependsOn: [], implicit: false },
    ],
  },
  {
    id: 'pipelines',
    level: 'project',
    machine: false,
    permissions: [{ id: 'pipelines.view', action: 'view', dependsOn: [], implicit: false }],
  },
];

const role = (overrides: Partial<RoleEntity>): RoleEntity => ({
  key: 'r-1',
  name: 'Release',
  description: '',
  level: 'workspace',
  holder: 'people',
  grantName: 'r-1',
  builtin: false,
  fullControl: false,
  permissions: ['workspace.view', 'workspace.edit', 'pipelines.view'],
  holderCount: 0,
  ...overrides,
});

const levels = () => ({
  instance: screen.getByRole('radio', { name: /^Instance/ }),
  workspace: screen.getByRole('radio', { name: /^Workspace/ }),
  project: screen.getByRole('radio', { name: /^Project/ }),
});

let create: ReturnType<typeof vi.fn>;
let update: ReturnType<typeof vi.fn>;
let catalog: ReturnType<typeof vi.fn>;
let list: ReturnType<typeof vi.fn>;
let cache: ReturnType<typeof withQueryClient>;
let restoreRegistry: () => void;
let navigator: ReturnType<typeof installTestNavigator>;

beforeEach(() => {
  vi.clearAllMocks();
  create = vi.fn().mockResolvedValue(role({}));
  update = vi.fn().mockResolvedValue(role({}));
  catalog = vi.fn().mockResolvedValue(areas);
  list = vi.fn().mockResolvedValue([]);
  cache = withQueryClient();
  navigator = installTestNavigator();
  restoreRegistry = withRegistry({
    roles: { roleRepository: { create, update, catalog, list } },
    access: {
      accessRepository: {
        heldPermissions: vi.fn().mockResolvedValue(new Set(['workspace.edit', 'pipelines.view'])),
      },
    },
  });
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
});

afterEach(() => {
  cache.restore();
  restoreRegistry();
  navigator.restore();
  permissionsStore.setState({ permissions: null });
});

const open = async (entity: RoleEntity) => {
  render(RoleEditor, { role: entity, listUrl: '/admin/roles' });
  await waitFor(() => expect(screen.getAllByRole('checkbox').length).toBeGreaterThan(0));
};

describe('RoleEditor', () => {
  it('starts with its header, with no link back to the list: the trail of the top bar has it', async () => {
    await open(role({}));

    const column = screen.getByRole('heading', { level: 1 }).closest('header')?.parentElement;
    expect(column?.firstElementChild?.tagName).toBe('HEADER');
    expect(screen.queryByRole('button', { name: 'Roles' })).not.toBeInTheDocument();
  });

  it('ends with the way back, then the main action, in a row that stays in view', async () => {
    await open(role({}));

    expect(formActions()).toEqual(['Cancel', 'Save']);
    const row = screen
      .getByRole('button', { name: 'Cancel' })
      .closest('[data-slot="form-actions-dock"]');
    expect(row).toHaveClass('sticky');
    expect(row?.closest('.overflow-y-auto, .overflow-auto, .overflow-hidden')).toBeNull();
  });

  it('asks before a navigation while a new role holds a value, not after its creation', async () => {
    render(RoleEditor, { listUrl: '/admin/roles' });
    await waitFor(() => expect(screen.getAllByRole('checkbox').length).toBeGreaterThan(0));
    expect(holdsLeave(vi.fn())).toBe(false);
    await userEvent.type(screen.getByLabelText('Name'), 'Release');
    expect(holdsLeave(vi.fn())).toBe(true);
    await userEvent.click(await screen.findByRole('button', { name: 'Stay' }));

    await userEvent.click(screen.getByRole('button', { name: 'Create role' }));
    await waitFor(() => expect(navigator.navigate).toHaveBeenCalled());
    expect(holdsLeave(vi.fn())).toBe(false);
  });

  it('asks before it loses the change of a role, and does not ask for a role as it was', async () => {
    await open(role({}));
    expect(holdsLeave(vi.fn())).toBe(false);
    await userEvent.type(screen.getByLabelText(/^Description/), 'Ships');
    expect(holdsLeave(vi.fn())).toBe(true);
  });

  it('deletes the role from the menu of the header', async () => {
    await open(role({}));

    await userEvent.click(screen.getByRole('button', { name: 'Actions of Release' }));
    await userEvent.click(await findFloating('menuitem', 'Delete'));

    expect(await screen.findByRole('dialog', { name: /Delete Release/ })).toBeInTheDocument();
  });

  it('still opens the list on Cancel', async () => {
    await open(role({}));

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(navigator.navigate).toHaveBeenCalledWith('/admin/roles', undefined);
  });

  it('sends the new level of a role with no holder, with the permissions of that level', async () => {
    await open(role({}));

    await userEvent.click(levels().project);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(update).toHaveBeenCalledOnce());
    expect(update.mock.calls[0]?.[0]).toEqual({
      id: 'r-1',
      name: 'Release',
      description: '',
      permissions: ['pipelines.view'],
      level: 'project',
    });
  });

  it('sends nothing on Save when the role is as it was, and says so', async () => {
    await open(role({}));
    const save = screen.getByRole('button', { name: 'Save' });
    await userEvent.click(save);
    expect(toast.info).toHaveBeenCalledWith('No changes to save.', { id: 'no-changes' });

    const edit = screen.getByRole('checkbox', { name: 'Workspace · Edit' });
    await userEvent.click(edit);
    await userEvent.click(edit);
    await userEvent.click(save);
    expect(toast.info).toHaveBeenCalledTimes(2);
    expect(update).not.toHaveBeenCalled();

    await userEvent.click(edit);
    await userEvent.click(save);
    await waitFor(() => expect(update).toHaveBeenCalledOnce());
  });

  it('does not save a role whose permissions did not load, and keeps the choices for them', async () => {
    catalog.mockRejectedValue(new Error('raw text'));
    render(RoleEditor, { listUrl: '/admin/roles' });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("We couldn't load the permissions");
    expect(screen.queryByText(/of 0 selected/)).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Name'), 'Release');

    const createButton = screen.getByRole('button', { name: 'Create role' });
    expect(createButton).toHaveAttribute('aria-disabled', 'true');
    expect(createButton).toHaveAccessibleDescription("We couldn't load the permissions");
    await userEvent.click(createButton);
    expect(create).not.toHaveBeenCalled();
    await userEvent.click(levels().project);

    catalog.mockResolvedValue(areas);
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('0 of 1 selected')).toBeInTheDocument();
    expect(createButton).toBeEnabled();
    expect(createButton).not.toHaveAttribute('aria-disabled');
  });

  it('keeps the permissions of a role that is changed before they load', async () => {
    let arrive: (value: unknown) => void = () => undefined;
    catalog.mockReturnValue(new Promise(resolve => (arrive = resolve)));
    render(RoleEditor, { role: role({}), listUrl: '/admin/roles' });
    expect(screen.getByRole('status', { name: 'Loading…' })).toBeInTheDocument();
    expect(screen.queryByText(/of 0 selected/)).not.toBeInTheDocument();

    await userEvent.click(levels().project);
    arrive(areas);

    expect(await screen.findByText('1 of 1 selected')).toBeInTheDocument();
  });

  it('sends no level when the level stays', async () => {
    await open(role({}));
    await userEvent.type(screen.getByLabelText('Description'), 'x');

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(update).toHaveBeenCalledOnce());
    expect(update.mock.calls[0]?.[0]).not.toHaveProperty('level');
  });

  it('sends one update for a double click on Save, and keeps Save off until the page goes', async () => {
    await open(role({}));
    await userEvent.type(screen.getByLabelText('Description'), 'x');
    const save = screen.getByRole('button', { name: 'Save' });

    // The two clicks of a fast double click come before the page draws again.
    void fireEvent.click(save);
    void fireEvent.click(save);

    await waitFor(() => expect(navigator.navigate).toHaveBeenCalledWith('/admin/roles', undefined));
    expect(save).toHaveAttribute('aria-disabled', 'true');
    expect(update).toHaveBeenCalledOnce();
  });

  it('locks the level of a role with a holder', async () => {
    await open(role({ holderCount: 2 }));

    const { instance, workspace, project } = levels();
    expect(instance).toBeDisabled();
    expect(workspace).toBeDisabled();
    expect(project).toBeDisabled();
  });

  it('keeps a saved role for apps out of the instance level', async () => {
    await open(role({ holder: 'apps' }));

    const { instance, project } = levels();
    expect(instance).toBeDisabled();
    expect(project).toBeEnabled();
  });
});

describe('RoleEditor: a new role', () => {
  const openNew = async () => {
    render(RoleEditor, { listUrl: '/admin/roles' });
    await waitFor(() => expect(screen.getAllByRole('checkbox').length).toBeGreaterThan(0));
    await userEvent.type(screen.getByLabelText('Name'), 'Release');
    return screen.getByRole('button', { name: 'Create role' });
  };

  it('asks for a name on Create, and sends nothing without it', async () => {
    render(RoleEditor, { listUrl: '/admin/roles' });
    await waitFor(() => expect(screen.getAllByRole('checkbox').length).toBeGreaterThan(0));

    await userEvent.click(screen.getByRole('button', { name: 'Create role' }));

    const name = screen.getByLabelText('Name');
    await waitFor(() => expect(name).toHaveFocus());
    expect(name).toHaveAccessibleDescription('Fill in this field.');
    expect(create).not.toHaveBeenCalled();
  });

  it('sends one create for a double click, and keeps Create off until the page goes', async () => {
    const button = await openNew();

    void fireEvent.click(button);
    void fireEvent.click(button);

    await waitFor(() => expect(navigator.navigate).toHaveBeenCalledWith('/admin/roles', undefined));
    expect(button).toHaveAttribute('aria-disabled', 'true');
    await fireEvent.click(button);
    expect(create).toHaveBeenCalledOnce();
  });

  it('lets a new try after a refusal', async () => {
    create.mockRejectedValueOnce(new ScyllaError('no', { code: 'PERMISSION_DENIED' }));
    const button = await openNew();

    await userEvent.click(button);
    const alert = await screen.findByRole('alert');
    // The button is far from the refusal, which comes into view.
    expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(alert);
    expect(button).toBeEnabled();

    await userEvent.click(button);
    await waitFor(() => expect(navigator.navigate).toHaveBeenCalledOnce());
    expect(create).toHaveBeenCalledTimes(2);
  });
});

describe('RoleEditor: copy from a role', () => {
  const operations = role({
    key: 'ops',
    name: 'Operations',
    level: 'project',
    grantName: 'ops',
    permissions: ['pipelines.view'],
  });

  const level = (name: string) => screen.getByRole('radio', { name: new RegExp(`^${name}`) });

  const openNew = async (props: { startKey?: string } = {}) => {
    list.mockResolvedValue([operations]);
    render(RoleEditor, { listUrl: '/acme/access/roles', workspaceId: 'w-1', ...props });
    await waitFor(() => expect(screen.getAllByRole('checkbox').length).toBeGreaterThan(0));
  };

  it('copies the level and the permissions of a role, and Undo puts the draft back', async () => {
    await openNew();

    await userEvent.click(screen.getByRole('button', { name: 'Copy from a role' }));
    await userEvent.click(await findFloating('option', 'Operations'));

    expect(screen.getByText(/Copied from Operations/)).toBeInTheDocument();
    expect(level('Project')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('checkbox', { name: 'Pipelines · View' })).toBeChecked();

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));

    expect(screen.queryByText(/Copied from/)).toBeNull();
    expect(level('Workspace')).toHaveAttribute('aria-checked', 'true');
  });

  it('says that the roles to copy did not load, and gives them after a new try', async () => {
    list.mockRejectedValue(new ScyllaError('down', { code: 'UNAVAILABLE' }));
    render(RoleEditor, { listUrl: '/acme/access/roles', workspaceId: 'w-1' });
    await userEvent.click(screen.getByRole('button', { name: 'Copy from a role' }));

    const alert = await findFloating('alert');
    expect(alert).toHaveTextContent("We couldn't load the roles");

    list.mockResolvedValue([operations]);
    await userEvent.click(within(alert).getByText('Try again'));
    expect(await findFloating('option', 'Operations')).toBeInTheDocument();
  });

  it('clears every permission with the empty role', async () => {
    await openNew();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Workspace · Edit' }));

    await userEvent.click(screen.getByRole('button', { name: 'Copy from a role' }));
    await userEvent.click(await findFloating('option', 'Empty role Clears every permission'));

    expect(screen.getByRole('checkbox', { name: 'Workspace · Edit' })).not.toBeChecked();
    expect(screen.getByText(/Copied from Empty role/)).toBeInTheDocument();
  });

  it('starts from the role of a link', async () => {
    await openNew({ startKey: 'ops' });

    await waitFor(() => expect(screen.getByText(/Copied from Operations/)).toBeInTheDocument());
    expect(level('Project')).toHaveAttribute('aria-checked', 'true');
  });

  it('has no Instance level and no Instance tab on a workspace page', async () => {
    catalog.mockResolvedValue([
      {
        id: 'users',
        level: 'platform',
        machine: false,
        permissions: [{ id: 'users.view', action: 'view', dependsOn: [], implicit: false }],
      },
      ...areas,
    ]);
    await openNew();

    expect(screen.queryByRole('radio', { name: /^Instance/ })).toBeNull();
    expect(screen.queryByRole('tab', { name: /Instance/ })).toBeNull();
    expect(screen.getAllByRole('tab')).toHaveLength(2);
  });
});
