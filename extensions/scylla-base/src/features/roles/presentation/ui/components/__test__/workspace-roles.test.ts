import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { getQueryClient } from '@scylla/core-sdk';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import type { RoleEntity, RoleHolderEntry } from '../../../../domain/entities/role.entity.ts';
import { sizeBoxes } from '@test/layout.ts';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import DeleteRoleDialog from '../../RoleEditor/DeleteRoleDialog.svelte';
import SaveRoleDialog from '../../RoleEditor/SaveRoleDialog.svelte';
import RolesLoadError from '../RolesLoadError.svelte';
import WorkspaceRolesList from '../WorkspaceRolesList.svelte';

const role = (overrides: Partial<RoleEntity>): RoleEntity => ({
  key: 'workspace-member',
  name: 'Workspace member',
  description: '',
  level: 'workspace',
  holder: 'people',
  grantName: 'member',
  builtin: true,
  fullControl: false,
  permissions: ['project.view'],
  holderCount: 4,
  ...overrides,
});

const custom = role({
  key: 'r-1',
  name: 'Release manager',
  grantName: 'r-1',
  builtin: false,
  workspaceId: 'w-1',
  holderCount: 3,
});

const holder = (
  actorId: string,
  displayName: string,
  over: Partial<RoleHolderEntry> = {},
): RoleHolderEntry => ({
  actorId,
  actorKind: 'user',
  displayName,
  handle: displayName.toLowerCase(),
  runner: false,
  scopeKind: 'workspace',
  scopeId: 'w-1',
  scopeName: 'acme',
  ...over,
});

let list: ReturnType<typeof vi.fn>;
let remove: ReturnType<typeof vi.fn>;
let holders: ReturnType<typeof vi.fn>;
let catalog: ReturnType<typeof vi.fn>;
let cache: ReturnType<typeof withQueryClient>;
let restoreRegistry: () => void;

beforeEach(() => {
  list = vi.fn().mockResolvedValue([role({}), custom]);
  remove = vi.fn().mockResolvedValue(undefined);
  catalog = vi.fn().mockResolvedValue([]);
  holders = vi.fn().mockResolvedValue({ total: 1, holders: [holder('a', 'Lina')] });
  cache = withQueryClient();
  restoreRegistry = withRegistry({
    roles: {
      roleRepository: {
        list,
        remove,
        catalog,
        holders,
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
  permissionsStore.setState({ permissions: null });
});

describe('WorkspaceRolesList', () => {
  it('splits the roles of the workspace from the roles of the instance', async () => {
    render(WorkspaceRolesList, { workspaceId: 'w-1', workspaceName: 'acme' });

    expect(await screen.findByText('Roles of acme')).toBeInTheDocument();
    expect(screen.getByText('Release manager')).toBeInTheDocument();
    expect(screen.getByText('From the instance')).toBeInTheDocument();
    expect(screen.getByText('4 holders')).toBeInTheDocument();
  });

  it('sorts the cards of the two sections with one order, from the header of each', async () => {
    sizeBoxes(799);
    render(WorkspaceRolesList, { workspaceId: 'w-1', workspaceName: 'acme' });
    await screen.findByText('Release manager');

    const [first, second] = screen.getAllByRole('button', { name: /^Sort by name/ });
    await userEvent.click(first);

    expect(first).toHaveAccessibleName('Sort by name (A to Z)');
    expect(second).toHaveAccessibleName('Sort by name (A to Z)');
  });

  it('keeps the roles when a refresh fails', async () => {
    render(WorkspaceRolesList, { workspaceId: 'w-1', workspaceName: 'acme' });
    await screen.findByText('Release manager');
    list.mockRejectedValue(new ScyllaError('down', { code: 'INTERNAL' }));

    await getQueryClient().refetchQueries();

    expect(list).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Release manager')).toBeInTheDocument();
  });

  it('shows the roles without the summary of their permissions when only the catalog fails', async () => {
    catalog.mockRejectedValue(new ScyllaError('down', { code: 'INTERNAL' }));
    render(WorkspaceRolesList, { workspaceId: 'w-1', workspaceName: 'acme' });

    const row = (await screen.findByText('Release manager')).closest('tr')!;
    expect(within(row).getByText('–')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the two sections and their titles while the roles load, with the rows at their height', () => {
    list.mockReturnValue(new Promise(() => {}));
    render(WorkspaceRolesList, { workspaceId: 'w-1', workspaceName: 'acme' });

    expect(screen.getByRole('heading', { name: 'Roles of acme' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'From the instance' })).toBeInTheDocument();
    const [own, others] = document.querySelectorAll('[data-part="roles-section-skeleton"]');
    // One loading for the page, not one for each section.
    expect(screen.getByRole('status', { name: 'Loading…' })).toBe(own);
    // The header of the table, then the roles: 2 in the first section, 5 in the second.
    expect(own?.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(3);
    expect(others?.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(6);
    const heights = [...own.querySelectorAll<HTMLElement>('[data-slot="skeleton"]')].map(
      bar => bar.style.height,
    );
    expect(heights).toEqual(['32px', '56px', '56px']);
  });

  it('shows the first holders as a stack of avatars, one for each actor, with their kind', async () => {
    list.mockResolvedValue([role({ holderCount: 5 })]);
    holders.mockResolvedValue({
      total: 5,
      holders: [
        holder('u-1', 'Lina'),
        holder('a-1', 'build-runner-01', { actorKind: 'app', handle: '', runner: true }),
        holder('u-1', 'Lina', { scopeKind: 'project', scopeId: 'p-1', scopeName: 'web' }),
        holder('a-2', 'github-ci', { actorKind: 'app', handle: '' }),
        holder('u-2', 'Omar'),
      ],
    });
    const { container } = render(WorkspaceRolesList, { workspaceId: 'w-1', workspaceName: 'acme' });

    expect(await screen.findByText('+1')).toBeInTheDocument();
    const stack = container.querySelector('[data-slot="holder-stack"]');
    expect(
      [...(stack?.querySelectorAll('[data-kind]') ?? [])].map(one => one.getAttribute('data-kind')),
    ).toEqual(['person', 'runner', 'app']);
    expect(screen.getByText('5 holders')).toBeInTheDocument();
    expect(holders).toHaveBeenCalledWith('workspace-member', 'w-1');
  });

  it('asks no holder without the right to read the members, and keeps the count', async () => {
    permissionsStore.setState({
      permissions: {
        scopes: [
          {
            scope: PermissionScope.SYSTEM,
            scopeId: '',
            access: { kind: 'restricted', permissions: [Permission.LIST_WORKSPACE_ROLES] },
          },
        ],
      },
    });
    render(WorkspaceRolesList, { workspaceId: 'w-1', workspaceName: 'acme' });

    expect(await screen.findByText('4 holders')).toBeInTheDocument();
    expect(holders).not.toHaveBeenCalled();
  });

  it('says so when the workspace has no custom role, with no action without onNew', async () => {
    list.mockResolvedValue([role({})]);
    render(WorkspaceRolesList, { workspaceId: 'w-1', workspaceName: 'acme' });

    const heading = await screen.findByRole('heading', { name: 'No custom roles yet' });
    const state = heading.closest<HTMLElement>('[data-slot="empty-state"]')!;
    expect(state).toHaveAttribute('data-size', 'compact');
    expect(within(state).queryByRole('button')).toBeNull();
  });

  it('offers a new role in the empty section, as the button of the page', async () => {
    list.mockResolvedValue([role({})]);
    const onNew = vi.fn();
    render(WorkspaceRolesList, { workspaceId: 'w-1', workspaceName: 'acme', onNew });

    const heading = await screen.findByRole('heading', { name: 'No custom roles yet' });
    const state = heading.closest<HTMLElement>('[data-slot="empty-state"]')!;
    await userEvent.click(within(state).getByRole('button', { name: 'New role' }));
    expect(onNew).toHaveBeenCalledOnce();
  });

  it('sorts the rows by name on a click on Role: A to Z, Z to A, then the default order', async () => {
    list.mockResolvedValue([
      role({ key: 'workspace-viewer', name: 'Workspace viewer' }),
      role({ key: 'r-2', name: 'auditor', grantName: 'r-2', builtin: false }),
      role({ key: 'project-editor', name: 'Project editor', level: 'project' }),
    ]);
    render(WorkspaceRolesList, { workspaceId: 'w-1', workspaceName: 'acme' });
    const header = await screen.findByRole('columnheader', { name: 'Role' });
    const names = () =>
      screen
        .getAllByRole('button')
        .filter(button => !button.hasAttribute('aria-haspopup'))
        // The description of a role is the trigger of its tooltip.
        .filter(button => button.dataset.slot !== 'tooltip-trigger')
        .map(button => button.textContent?.trim())
        .filter(name => name !== 'Role');

    expect(header).toHaveAttribute('aria-sort', 'none');
    expect(names()).toEqual(['Workspace viewer', 'auditor', 'Project editor']);

    await userEvent.click(within(header).getByRole('button'));
    expect(header).toHaveAttribute('aria-sort', 'ascending');
    expect(names()).toEqual(['auditor', 'Project editor', 'Workspace viewer']);

    await userEvent.click(within(header).getByRole('button'));
    expect(header).toHaveAttribute('aria-sort', 'descending');
    expect(names()).toEqual(['Workspace viewer', 'Project editor', 'auditor']);

    await userEvent.click(within(header).getByRole('button'));
    expect(header).toHaveAttribute('aria-sort', 'none');
    expect(names()).toEqual(['Workspace viewer', 'auditor', 'Project editor']);
  });

  it('shows the type beside the name and the level under it', async () => {
    render(WorkspaceRolesList, { workspaceId: 'w-1', workspaceName: 'acme' });

    const custom = (await screen.findByRole('button', { name: 'Release manager' })).parentElement;
    expect(within(custom as HTMLElement).getByText('Custom')).toBeInTheDocument();
    const builtin = screen.getByRole('button', { name: 'Workspace member' }).parentElement;
    expect(within(builtin as HTMLElement).getByText('Built-in')).toBeInTheDocument();
    expect(screen.getAllByText('Workspace')).toHaveLength(2);
  });
});

describe('RolesLoadError', () => {
  const failure = {
    title: "We couldn't load the roles",
    message: "Can't reach the server. Try again in a moment.",
    retrying: false,
    onRetry: () => {},
  };

  it('tells what failed in the shared error state, and tries again', async () => {
    const onRetry = vi.fn();
    render(RolesLoadError, { error: new Error('boom'), failure: { ...failure, onRetry } });

    const alert = screen.getByRole('alert');
    expect(alert).toHaveAttribute('data-slot', 'error-state');
    expect(alert).toHaveAttribute('data-size', 'default');
    expect(
      within(alert).getByRole('heading', { level: 2, name: "We couldn't load the roles" }),
    ).toBeInTheDocument();
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
    // The reason of this failure, not one text for all.
    expect(alert).toHaveTextContent("Can't reach the server. Try again in a moment.");
  });

  it('shows no trace with no network: no server answered', () => {
    render(RolesLoadError, {
      error: null,
      failure: { title: "You're offline", message: 'Later', retrying: false },
    });

    expect(screen.getByRole('alert').querySelector('code')).not.toBeInTheDocument();
  });

  it('keeps the trace of the failure while the retry runs, with a busy button', async () => {
    const error = new ScyllaError('down', { code: 'UNAVAILABLE', rpc: '/roles.RoleService/List' });
    const { rerender } = render(RolesLoadError, { error, failure });
    expect(screen.getByText('UNAVAILABLE · List')).toBeInTheDocument();

    // The query gives `error: null` while the new try runs.
    await rerender({ error: null, failure: { ...failure, message: undefined, retrying: true } });

    expect(screen.getByText('UNAVAILABLE · List')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });
});

describe('DeleteRoleDialog', () => {
  const props = {
    role: custom,
    workspaceId: 'w-1',
    open: true,
    onOpenChange: vi.fn(),
    onDeleted: vi.fn(),
  };

  it('needs a target while people hold the role', async () => {
    render(DeleteRoleDialog, props);

    expect(await screen.findByText('Lina')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Move holders and delete' }));
    const target = screen.getByRole('combobox', { name: 'Move the holders to' });
    await vi.waitFor(() => expect(target).toHaveFocus());
    expect(target).toHaveAccessibleDescription('Choose a role.');
    expect(remove).not.toHaveBeenCalled();
  });

  it('deletes a role with no holder at once', async () => {
    const onDeleted = vi.fn();
    render(DeleteRoleDialog, { ...props, role: { ...custom, holderCount: 0 }, onDeleted });

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));

    await vi.waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(remove).toHaveBeenCalledWith('r-1', undefined);
  });
});

describe('SaveRoleDialog', () => {
  it('shows the change before the save', async () => {
    const onConfirm = vi.fn();
    render(SaveRoleDialog, {
      role: custom,
      next: new Set(['pipelines.run']),
      areas: [
        {
          id: 'pipelines',
          level: 'project',
          machine: false,
          permissions: [{ id: 'pipelines.run', action: 'run', dependsOn: [], implicit: false }],
        },
      ],
      open: true,
      pending: false,
      onOpenChange: vi.fn(),
      onConfirm,
    });

    expect(screen.getByText('Save Release manager?')).toBeInTheDocument();
    expect(screen.getByText('Run pipelines')).toBeInTheDocument();
    expect(screen.getByText('project.view')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save for 3 holders' }));
    expect(onConfirm).toHaveBeenCalled();
    const footer = screen
      .getByRole('button', { name: 'Cancel' })
      .closest('[data-slot=dialog-footer]');
    expect(footer).toContainElement(screen.getByRole('button', { name: 'Save for 3 holders' }));
  });
});
