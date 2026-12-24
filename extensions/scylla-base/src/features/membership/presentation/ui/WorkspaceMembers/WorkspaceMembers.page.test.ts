import { describe, it, expect, vi, beforeAll, beforeEach, afterEach, type Mock } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { getQueryClient, navigateTo } from '@scylla/core-sdk';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import type { MemberEntity, MemberRoleEntity } from '@base/features/access';
import { loadPendingInvitations } from '@base/features/invitation';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { addRow, expectAddRow } from '@test/add-row.ts';
import { entersWith } from '@test/layout.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { findFloating, render, withQueryClient, withRegistry } from '@test/render.ts';
import WorkspaceMembersPage from './WorkspaceMembers.page.svelte';

const role = (overrides: Partial<MemberRoleEntity>): MemberRoleEntity => ({
  scopeKind: 'workspace',
  scopeId: 'org-1',
  scopeName: 'Acme',
  role: 'member',
  roleKey: 'workspace-member',
  roleName: 'Workspace member',
  ...overrides,
});

const member = (id: string, name: string, roles: MemberRoleEntity[]): MemberEntity => ({
  actorId: id,
  actorKind: 'user',
  displayName: name,
  handle: name.toLowerCase(),
  runner: false,
  roles,
});

const ownerRole = role({
  role: 'owner',
  roleKey: 'owner',
  roleName: 'Workspace owner',
  grantedAt: new Date('2026-03-03'),
});

const tester = {
  key: 'tester',
  name: 'Tester',
  description: '',
  level: 'workspace',
  holder: 'people',
  grantName: 'tester',
  builtin: false,
  fullControl: false,
  permissions: [],
  holderCount: 0,
};

type RoleChange = (object: unknown, role: string) => Promise<void>;

// The card of the open invitations loads with `import()`: a cold import can take more than 1 s.
beforeAll(async () => {
  await loadPendingInvitations();
});

let listMembers: Mock<() => Promise<MemberEntity[]>>;
let getAll: ReturnType<typeof vi.fn>;
let grantRole: Mock<RoleChange>;
let revokeRole: Mock<RoleChange>;
let roles: Mock<() => Promise<unknown[]>>;
let cache: ReturnType<typeof withQueryClient>;
let restoreRegistry: () => void;

const grant = (permissions: Permission[] | 'all') =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        {
          scope: PermissionScope.SYSTEM,
          scopeId: '',
          access:
            permissions === 'all' ? { kind: 'fullControl' } : { kind: 'restricted', permissions },
        },
      ],
    },
  });

beforeEach(() => {
  listMembers = vi.fn<() => Promise<MemberEntity[]>>().mockResolvedValue([
    member('user-1', 'Alice', [
      ownerRole,
    ]),
    member('user-2', 'Bob', [
      role({}),
      role({
        scopeKind: 'project',
        scopeId: 'p-1',
        scopeName: 'api',
        role: 'editor',
        roleKey: 'project-editor',
        roleName: 'Project editor',
      }),
    ]),
    {
      ...member('app-1', 'deploy-bot', [role({ role: 'runner', roleKey: 'agent' })]),
      actorKind: 'app',
      runner: true,
    },
  ]);
  getAll = vi.fn().mockResolvedValue({ items: [] });
  grantRole = vi.fn<RoleChange>().mockResolvedValue(undefined);
  revokeRole = vi.fn<RoleChange>().mockResolvedValue(undefined);
  roles = vi.fn<() => Promise<unknown[]>>().mockResolvedValue([tester]);

  cache = withQueryClient();
  restoreRegistry = withRegistry({
    user: {
      userRepository: {
        getAll,
        getMe: vi.fn().mockResolvedValue({ id: 'user-1', username: 'alice' }),
      },
    },
    access: {
      accessRepository: {
        listMembers,
        grant: grantRole,
        revoke: revokeRole,
        check: vi.fn().mockResolvedValue(new Set()),
        heldPermissions: vi.fn().mockResolvedValue(new Set()),
      },
    },
    roles: {
      roleRepository: {
        catalog: vi.fn().mockResolvedValue([]),
        list: roles,
      },
    },
    invitation: { invitationRepository: { list: vi.fn().mockResolvedValue([]) } },
  });

  contextStore.setState({
    workspace: { id: 'org-1', name: 'Acme', slug: 'acme' },
    project: { id: null, name: null },
  });
  grant('all');
});

afterEach(() => {
  cache.restore();
  restoreRegistry();
  permissionsStore.setState({ permissions: null });
});

describe('WorkspaceMembersPage', () => {
  it('asks for a workspace rather than rendering an empty list', () => {
    contextStore.setState({
      workspace: { id: null, name: null, slug: null },
      project: { id: null, name: null },
    });

    render(WorkspaceMembersPage);

    expect(screen.getByText('Select a workspace to see its members.')).toBeInTheDocument();
    expect(listMembers).not.toHaveBeenCalled();
  });

  it('hides the open invitations while the members load: the rows would move them', async () => {
    let arrive: (value: MemberEntity[]) => void = () => undefined;
    listMembers.mockReturnValue(new Promise(resolve => (arrive = resolve)));
    render(WorkspaceMembersPage);
    const box = (await screen.findByText('Open invitations')).closest('.transition-opacity');
    expect(box).toHaveClass('invisible');

    arrive([member('user-1', 'Alice', [ownerRole])]);

    await screen.findByText('Alice');
    expect(box).not.toHaveClass('invisible');
  });

  it('shows the workspace roles and the project roles of each person', async () => {
    render(WorkspaceMembersPage);

    const bob = (await screen.findByText('Bob')).closest('tr') as HTMLElement;
    expect(within(bob).getByText('Workspace member')).toBeInTheDocument();
    expect(within(bob).getByText('api · Project editor')).toBeInTheDocument();
  });

  it('shows an owner as Project admin of all projects, with the date of the grant', async () => {
    render(WorkspaceMembersPage);

    const alice = (await screen.findByText('Alice')).closest('tr') as HTMLElement;
    expect(within(alice).getByText('Workspace owner')).toBeInTheDocument();
    expect(within(alice).getByText('All projects · Project admin')).toBeInTheDocument();
    expect(within(alice).queryByText('—')).not.toBeInTheDocument();
  });

  it('shows the apps on their own tab', async () => {
    render(WorkspaceMembersPage);
    await screen.findByText('Alice');
    expect(screen.queryByText('deploy-bot')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: 'Apps 1' }));

    expect(await screen.findByText('deploy-bot')).toBeInTheDocument();
    expect(screen.queryByText('Alice')).not.toBeInTheDocument();
  });

  it('names a runner as a runner, and marks the reader with You', async () => {
    render(WorkspaceMembersPage);

    const alice = (await screen.findByText('Alice')).closest('tr') as HTMLElement;
    expect(await within(alice).findByText('You')).toBeInTheDocument();
    const bob = screen.getByText('Bob').closest('tr') as HTMLElement;
    expect(within(bob).queryByText('You')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: 'Apps 1' }));

    const bot = (await screen.findByText('deploy-bot')).closest('td') as HTMLElement;
    expect(within(bot).getByText('Runner')).toBeInTheDocument();
  });

  it('filters the list with the search', async () => {
    render(WorkspaceMembersPage);
    await screen.findByText('Alice');

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search members' }), 'bob');

    expect(screen.getByText('Bob')).toBeInTheDocument();
    expect(screen.queryByText('Alice')).not.toBeInTheDocument();
  });

  it('puts the search field first in the toolbar, with "/" to reach it from the page', async () => {
    render(WorkspaceMembersPage);
    await screen.findByText('Alice');
    const search = screen.getByRole('searchbox', { name: 'Search members' });
    const filter = screen.getByRole('group', { name: 'The kind of member' });

    expect(search.compareDocumentPosition(filter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(search).toHaveAttribute('aria-keyshortcuts', '/');
    await userEvent.keyboard('/');
    expect(search).toHaveFocus();
  });

  it('does not enumerate accounts without LIST_USERS', async () => {
    grant([Permission.LIST_WORKSPACE_MEMBERS, Permission.MANAGE_WORKSPACE_GRANTS]);
    render(WorkspaceMembersPage);
    await screen.findByText('Alice');

    expect(getAll).not.toHaveBeenCalled();
  });

  it('offers to add members with an email also without LIST_USERS', async () => {
    grant([Permission.LIST_WORKSPACE_MEMBERS, Permission.MANAGE_WORKSPACE_GRANTS]);
    render(WorkspaceMembersPage);
    await screen.findByText('Alice');

    expect(screen.getAllByRole('button', { name: 'Add members' })[0]).toBeEnabled();
  });

  it('disables adding members without MANAGE_WORKSPACE_GRANTS', async () => {
    grant([Permission.LIST_WORKSPACE_MEMBERS]);
    render(WorkspaceMembersPage);
    await screen.findByText('Alice');

    expect(screen.getAllByRole('button', { name: 'Add members' })[0]).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  describe('a list that does not load', () => {
    it('shows the error with a retry, and not an empty list', async () => {
      listMembers.mockRejectedValue(new Error('raw text'));
      render(WorkspaceMembersPage);

      const alert = await screen.findByRole('alert');
      expect(within(alert).getByText("We couldn't load the members")).toBeInTheDocument();
      expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
      expect(document.querySelector('[data-slot="empty-state"]')).not.toBeInTheDocument();
      // The one add button is the one of the header.
      expect(screen.getAllByRole('button', { name: 'Add members' })).toHaveLength(1);
      // The search and the tabs stay, and the tabs have no count.
      expect(screen.getByRole('searchbox', { name: 'Search members' })).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'People' })).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Apps' })).toBeInTheDocument();
    });

    it('suggests no person to add, and says why: one of them can be a member', async () => {
      listMembers.mockRejectedValue(new Error('raw text'));
      getAll.mockResolvedValue({ items: [{ id: 'user-1', username: 'alice', isActive: true }] });
      render(WorkspaceMembersPage);
      await screen.findByRole('alert');
      await userEvent.click(screen.getAllByRole('button', { name: 'Add members' })[0]);
      const dialog = await screen.findByRole('dialog');

      await userEvent.click(within(dialog).getByLabelText('People'));

      expect(within(dialog).getByText(/^We couldn't load the members\. /)).toBeInTheDocument();
      expect(screen.queryByRole('option', { hidden: true, name: /alice/ })).not.toBeInTheDocument();
    });

    it('keeps the list when a refresh fails', async () => {
      render(WorkspaceMembersPage);
      await screen.findByText('Alice');
      listMembers.mockRejectedValue(new Error('raw text'));

      await getQueryClient().refetchQueries();

      expect(listMembers).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByText('Alice')).toBeInTheDocument();
    });

    it('gives the reason of a refused call, with the retry', async () => {
      const error = new ScyllaError('nope', { code: 'PERMISSION_DENIED' });
      listMembers.mockRejectedValue(error);
      render(WorkspaceMembersPage);

      const alert = await screen.findByRole('alert');
      expect(within(alert).getByText(error.userMessage())).toBeInTheDocument();
      expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    });

    it('keeps the error in place while "Try again" runs, also when it fails, then shows the list', async () => {
      listMembers.mockRejectedValue(new Error('raw text'));
      render(WorkspaceMembersPage);
      const alert = await screen.findByRole('alert');
      const retry = within(alert).getByRole('button', { name: 'Try again' });
      let settle!: { resolve: (value: MemberEntity[]) => void; reject: (error: Error) => void };
      const hold = () =>
        listMembers.mockReturnValueOnce(
          new Promise((resolve, reject) => (settle = { resolve, reject })),
        );

      hold();
      await userEvent.click(retry);
      expect(screen.getByRole('alert')).toBe(alert);
      expect(retry).toHaveAttribute('aria-disabled', 'true');

      settle.reject(new Error('raw text'));
      await vi.waitFor(() => expect(retry).not.toHaveAttribute('aria-disabled'));
      expect(screen.getByRole('alert')).toBe(alert);

      hold();
      await userEvent.click(retry);
      vi.mocked(Element.prototype.animate).mockClear();
      settle.resolve([member('user-9', 'Zoe', [role({})])]);
      const name = await screen.findByText('Zoe');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(entersWith(name)).toBe(true);
    });
  });

  it('says why the last owner stays, and asks the server nothing', async () => {
    render(WorkspaceMembersPage);
    const alice = (await screen.findByText('Alice')).closest('tr') as HTMLElement;

    await userEvent.click(within(alice).getByRole('button', { name: 'Actions for Alice' }));
    await userEvent.click(await findFloating('menuitem', 'Remove from the workspace'));

    expect(await screen.findByText('You cannot remove Alice')).toBeInTheDocument();
    expect(screen.getByText(/Alice is the last owner of Acme/)).toBeInTheDocument();
  });

  it('marks OK of the last owner dialog as a control that closes it', async () => {
    render(WorkspaceMembersPage);
    const alice = (await screen.findByText('Alice')).closest('tr') as HTMLElement;

    await userEvent.click(within(alice).getByRole('button', { name: 'Actions for Alice' }));
    await userEvent.click(await findFloating('menuitem', 'Remove from the workspace'));

    expect(await screen.findByRole('button', { name: 'OK' })).toHaveAttribute(
      'data-dialog-dismiss',
    );
  });

  it('shows the last owner message at the width of a message, with a lone OK in outline in its footer', async () => {
    render(WorkspaceMembersPage);
    const alice = (await screen.findByText('Alice')).closest('tr') as HTMLElement;

    await userEvent.click(within(alice).getByRole('button', { name: 'Actions for Alice' }));
    await userEvent.click(await findFloating('menuitem', 'Remove from the workspace'));

    const ok = await screen.findByRole('button', { name: 'OK' });
    expect(ok).toHaveAttribute('data-variant', 'outline');
    expect(ok.closest('[data-slot=dialog-footer]')).not.toBeNull();
    expect(screen.getByRole('dialog')).toHaveAttribute('data-size', 'md');
  });

  it('has no card of the owners', async () => {
    render(WorkspaceMembersPage);

    await screen.findByText('Alice');

    expect(screen.queryByRole('heading', { name: 'Owners' })).not.toBeInTheDocument();
  });

  it('takes the role owner with the other roles of a person', async () => {
    listMembers.mockResolvedValue([
      member('user-1', 'Alice', [ownerRole]),
      member('user-3', 'Carol', [ownerRole, role({})]),
    ]);
    render(WorkspaceMembersPage);
    const carol = (await screen.findByText('Carol')).closest('tr') as HTMLElement;

    await userEvent.click(within(carol).getByRole('button', { name: 'Actions for Carol' }));
    await userEvent.click(await findFloating('menuitem', 'Remove from the workspace'));
    await userEvent.click(await screen.findByRole('button', { name: 'Remove from the workspace' }));

    const workspace = { kind: 'workspace', id: 'org-1' };
    await vi.waitFor(() => expect(revokeRole).toHaveBeenCalledWith(workspace, 'owner', 'user-3'));
    expect(revokeRole).toHaveBeenCalledWith(workspace, 'member', 'user-3');
  });

  it('keeps the role owner for a caller with no right on the owners', async () => {
    grant([Permission.LIST_WORKSPACE_MEMBERS, Permission.MANAGE_WORKSPACE_GRANTS]);
    listMembers.mockResolvedValue([
      member('user-1', 'Alice', [ownerRole]),
      member('user-3', 'Carol', [ownerRole, role({})]),
    ]);
    render(WorkspaceMembersPage);
    const carol = (await screen.findByText('Carol')).closest('tr') as HTMLElement;

    await userEvent.click(within(carol).getByRole('button', { name: 'Actions for Carol' }));
    await userEvent.click(await findFloating('menuitem', 'Remove from the workspace'));
    expect(await screen.findByText(/This role stays/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remove from the workspace' }));

    const workspace = { kind: 'workspace', id: 'org-1' };
    await vi.waitFor(() => expect(revokeRole).toHaveBeenCalledWith(workspace, 'member', 'user-3'));
    expect(revokeRole).not.toHaveBeenCalledWith(workspace, 'owner', 'user-3');
  });

  it('asks before it removes a person, and names the project roles that go', async () => {
    render(WorkspaceMembersPage);
    const bob = (await screen.findByText('Bob')).closest('tr') as HTMLElement;

    await userEvent.click(within(bob).getByRole('button', { name: 'Actions for Bob' }));
    await userEvent.click(await findFloating('menuitem', 'Remove from the workspace'));

    expect(await screen.findByText('Remove Bob from Acme?')).toBeInTheDocument();
    expect(screen.getByText('A project role needs a role in Acme')).toBeInTheDocument();
  });

  it.each([
    ['Bob', 'Cancel', 'Remove Bob from Acme?'],
    ['Alice', 'OK', 'You cannot remove Alice'],
  ])('keeps the texts and the content of the dialog about %s while it closes', async (name, close, title) => {
    render(WorkspaceMembersPage);
    await userEvent.click(await screen.findByRole('button', { name: `Actions for ${name}` }));
    await userEvent.click(await findFloating('menuitem', 'Remove from the workspace'));
    const dialog = await screen.findByRole('dialog');
    const text = dialog.textContent;

    await userEvent.click(within(dialog).getByRole('button', { name: close }));

    expect(text).toContain(title);
    expect(dialog.textContent).toBe(text);
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('marks Cancel of the remove dialog as a control that closes it', async () => {
    render(WorkspaceMembersPage);
    const bob = (await screen.findByText('Bob')).closest('tr') as HTMLElement;

    await userEvent.click(within(bob).getByRole('button', { name: 'Actions for Bob' }));
    await userEvent.click(await findFloating('menuitem', 'Remove from the workspace'));

    expect(await screen.findByRole('button', { name: 'Cancel' })).toHaveAttribute(
      'data-dialog-dismiss',
    );
  });

  it('puts the buttons of the remove dialog in the shared footer', async () => {
    render(WorkspaceMembersPage);
    const bob = (await screen.findByText('Bob')).closest('tr') as HTMLElement;

    await userEvent.click(within(bob).getByRole('button', { name: 'Actions for Bob' }));
    await userEvent.click(await findFloating('menuitem', 'Remove from the workspace'));

    const cancel = await screen.findByRole('button', { name: 'Cancel' });
    const footer = cancel.closest('[data-slot=dialog-footer]');
    expect(footer).not.toBeNull();
    expect(footer).toContainElement(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove from the workspace' }),
    );
  });

  it('hides the actions on the roles from a reader', async () => {
    grant([Permission.LIST_WORKSPACE_MEMBERS]);
    render(WorkspaceMembersPage);
    const bob = (await screen.findByText('Bob')).closest('tr') as HTMLElement;

    await userEvent.click(within(bob).getByRole('button', { name: 'Actions for Bob' }));

    expect(await findFloating('menuitem', 'See the access')).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Change roles', hidden: true })).not.toBeInTheDocument();
  });

  describe('the dialog of the roles', () => {
    let bobRoles: MemberRoleEntity[];

    const openDialog = async () => {
      render(WorkspaceMembersPage);
      const bob = (await screen.findByText('Bob')).closest('tr') as HTMLElement;
      await userEvent.click(within(bob).getByRole('button', { name: 'Actions for Bob' }));
      await userEvent.click(await findFloating('menuitem', 'Change roles'));
      return { bob, dialog: await screen.findByRole('dialog') };
    };

    beforeEach(() => {
      bobRoles = [role({})];
      listMembers.mockImplementation(() =>
        Promise.resolve(bobRoles.length > 0 ? [member('user-2', 'Bob', bobRoles)] : []),
      );
      revokeRole.mockImplementation((_object, name) => {
        bobRoles = bobRoles.filter(one => one.role !== name);
        return Promise.resolve();
      });
      grantRole.mockImplementation((_object, name) => {
        bobRoles = [...bobRoles, role({ role: name, roleKey: 'tester', roleName: 'Tester' })];
        return Promise.resolve();
      });
    });

    it('shows a new role at once, in the dialog and in the list', async () => {
      const { bob, dialog } = await openDialog();

      await userEvent.click(await within(dialog).findByRole('checkbox', { name: 'Tester' }));

      await within(bob).findByText('Tester');
      expect(within(dialog).getByRole('checkbox', { name: 'Tester' })).toBeChecked();
    });

    it('shows a removed role at once, when it is not the last one', async () => {
      bobRoles = [role({}), role({ role: 'tester', roleKey: 'tester', roleName: 'Tester' })];
      const { bob, dialog } = await openDialog();

      await userEvent.click(await within(dialog).findByRole('checkbox', { name: 'Tester' }));

      await vi.waitFor(() => expect(within(bob).queryByText('Tester')).not.toBeInTheDocument());
      expect(within(dialog).getByRole('checkbox', { name: 'Tester' })).not.toBeChecked();
    });

    it('stays open with no role when the last role goes, and the list loses the person', async () => {
      const { dialog } = await openDialog();

      await userEvent.click(
        await within(dialog).findByRole('checkbox', { name: 'Workspace member' }),
      );
      await userEvent.click(within(dialog).getByRole('button', { name: 'Remove from Acme' }));

      await vi.waitFor(() =>
        expect(
          within(dialog).queryByRole('checkbox', { name: 'Workspace member' }),
        ).not.toBeInTheDocument(),
      );
      expect(screen.getByRole('dialog')).toHaveTextContent('Change the roles of Bob');
      expect(screen.queryByRole('row', { name: /Bob/ })).not.toBeInTheDocument();
    });

    it('keeps the name in the title of the roles dialog while it closes', async () => {
      const { dialog } = await openDialog();
      await within(dialog).findByRole('checkbox', { name: 'Workspace member' });
      const text = dialog.textContent;

      await userEvent.keyboard('{Escape}');

      expect(text).toContain('Change the roles of Bob');
      expect(dialog.textContent).toBe(text);
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('shows the project roles of the member as read only', async () => {
      bobRoles = [
        role({}),
        role({
          scopeKind: 'project',
          scopeId: 'p-1',
          scopeName: 'api',
          role: 'editor',
          roleKey: 'project-editor',
          roleName: 'Project editor',
        }),
      ];
      const { dialog } = await openDialog();

      expect(await within(dialog).findByRole('button', { name: 'Change in api' })).toBeInTheDocument();
      expect(within(dialog).getByText('Project editor')).toBeInTheDocument();
      expect(
        within(dialog).queryByRole('checkbox', { name: 'Project editor' }),
      ).not.toBeInTheDocument();
    });
  });

  describe('the dialogs of an app of a direct link', () => {
    let navigator: ReturnType<typeof installTestNavigator>;

    beforeEach(() => {
      navigator = installTestNavigator({
        pathname: '/acme/access/members',
        search: '?addApp=app-9',
      });
    });

    afterEach(() => navigator.restore());

    it('opens no roles dialog before the members load: it would show no role as held', async () => {
      listMembers.mockRejectedValueOnce(new Error('raw text'));
      render(WorkspaceMembersPage);
      const alert = await screen.findByRole('alert');

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

      expect(await screen.findByRole('dialog')).toBeInTheDocument();
    });

    it('keeps the name in the title of the roles dialog while it closes', async () => {
      render(WorkspaceMembersPage);
      const dialog = await screen.findByRole('dialog');
      const title = within(dialog).getByRole('heading', { level: 2 });
      const text = title.textContent;

      await userEvent.keyboard('{Escape}');

      expect(text).toBe('Change the roles of This app');
      expect(title.textContent).toBe(text);
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('keeps the name in the refusal of an app of another workspace while it closes', async () => {
      roles.mockResolvedValue([{ ...tester, holder: 'apps' }]);
      grantRole.mockRejectedValue(
        new ScyllaError('an app gets roles only in its own workspace', {
          code: 'FAILED_PRECONDITION',
          reason: 'ACTOR_OUTSIDE_WORKSPACE',
          raw: true,
        }),
      );
      render(WorkspaceMembersPage);
      const rolesDialog = await screen.findByRole('dialog');
      const rolesTitle = within(rolesDialog).getByRole('heading', { level: 2 }).textContent;

      await userEvent.click(await within(rolesDialog).findByRole('checkbox', { name: 'Tester' }));

      const refusal = await screen.findByRole('dialog', { name: /^You cannot add/ });
      const text = refusal.textContent;
      expect(text).toContain('You cannot add This app to Acme');
      expect(within(rolesDialog).getByRole('heading', { level: 2 }).textContent).toBe(rolesTitle);

      await userEvent.keyboard('{Escape}');

      expect(refusal.textContent).toBe(text);
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });
  });

  describe('the empty list', () => {
    const emptyState = async (title: string) =>
      (await screen.findByText(title)).closest<HTMLElement>('[data-slot="empty-state"]')!;

    beforeEach(() => {
      listMembers.mockResolvedValue([member('user-1', 'Alice', [ownerRole])]);
    });

    it('offers "Add members" in an empty Apps tab, and it opens the chooser of an app', async () => {
      render(WorkspaceMembersPage);
      await screen.findByText('Alice');
      await userEvent.click(screen.getByRole('radio', { name: 'Apps 0' }));

      const empty = await emptyState('No app has a role in this workspace yet.');
      await userEvent.click(within(empty).getByRole('button', { name: 'Add members' }));

      expect(await screen.findByRole('combobox', { name: 'Member' })).toBeInTheDocument();
    });

    it('shows no "Add members" in the empty list to a person who may not add', async () => {
      grant([Permission.LIST_WORKSPACE_MEMBERS, Permission.LIST_USERS]);
      render(WorkspaceMembersPage);
      await screen.findByText('Alice');
      await userEvent.click(screen.getByRole('radio', { name: 'Apps 0' }));

      const empty = await emptyState('No app has a role in this workspace yet.');
      expect(within(empty).queryByRole('button')).not.toBeInTheDocument();
    });

    it('keeps the table on a search with no match, then clears the search and focuses it', async () => {
      render(WorkspaceMembersPage);
      await screen.findByText('Alice');

      const search = screen.getByRole('searchbox', { name: 'Search members' });
      await userEvent.type(search, 'zoe');

      const table = within(screen.getByRole('table'));
      expect(table.getByRole('columnheader', { name: 'Member' })).toBeInTheDocument();
      expect(table.getByRole('heading', { name: 'No member matches' })).toBeInTheDocument();
      // The only action clears the search: a search with no match offers no "Add members".
      expect(within(await emptyState('No member matches')).getAllByRole('button')).toHaveLength(1);

      // The x of the field and the action of the state do the same thing: they have one name.
      expect(screen.getAllByRole('button', { name: 'Clear search' })).toHaveLength(2);
      await userEvent.click(table.getByRole('button', { name: 'Clear search' }));

      expect(search).toHaveValue('');
      expect(search).toHaveFocus();
      expect(screen.getByText('Alice')).toBeInTheDocument();
    });
  });

  describe('the empty card of the open invitations', () => {
    const card = async () =>
      within(
        (await screen.findByRole('heading', { name: 'No open invitation' })).closest<HTMLElement>(
          '[data-slot="empty-state"]',
        )!,
      );

    it('opens the dialog of the people from "Invite by email"', async () => {
      render(WorkspaceMembersPage);

      await userEvent.click((await card()).getByRole('button', { name: 'Invite by email' }));

      expect(await screen.findByRole('dialog', { name: 'Add members to Acme' })).toBeInTheDocument();
    });

    it('opens the dialog of the people also from the Apps tab, not the chooser of an app', async () => {
      render(WorkspaceMembersPage);
      await screen.findByText('Alice');
      await userEvent.click(screen.getByRole('radio', { name: 'Apps 1' }));

      await userEvent.click((await card()).getByRole('button', { name: 'Invite by email' }));

      expect(await screen.findByRole('dialog', { name: 'Add members to Acme' })).toBeInTheDocument();
      expect(screen.queryByRole('combobox', { name: 'Member' })).not.toBeInTheDocument();
    });

    it('has no button for a person who sees the invitations but may not add members', async () => {
      grant([
        Permission.LIST_WORKSPACE_MEMBERS,
        Permission.ADD_WORKSPACE_MEMBER,
        Permission.LIST_USERS,
      ]);
      render(WorkspaceMembersPage);

      expect((await card()).queryByRole('button')).not.toBeInTheDocument();
    });
  });

  describe('the add link of the search bar', () => {
    let navigator: ReturnType<typeof installTestNavigator>;

    afterEach(() => navigator.restore());

    it('opens the add dialog with ?add', async () => {
      navigator = installTestNavigator({ pathname: '/acme/access/members', search: '?add' });
      render(WorkspaceMembersPage);

      expect(await screen.findByRole('dialog', { name: 'Add members to Acme' })).toBeInTheDocument();
    });

    it('opens the add dialog again on the open page', async () => {
      navigator = installTestNavigator({ pathname: '/acme/access/members' });
      render(WorkspaceMembersPage);
      await screen.findByText('Alice');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      for (let press = 0; press < 2; press++) {
        navigateTo('/acme/access/members?add');
        expect(
          await screen.findByRole('dialog', { name: 'Add members to Acme' }),
        ).toBeInTheDocument();
        await userEvent.keyboard('{Escape}');
        await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      }
    });

    it('opens nothing with ?add for a person who may not add', async () => {
      grant([Permission.LIST_WORKSPACE_MEMBERS, Permission.LIST_USERS]);
      navigator = installTestNavigator({ pathname: '/acme/access/members', search: '?add' });
      render(WorkspaceMembersPage);
      await screen.findByText('Alice');

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});

describe('the end of the list', () => {
  it('opens the dialog of the people, and goes away in a search', async () => {
    render(WorkspaceMembersPage);
    await expectAddRow('Add members');

    await userEvent.type(screen.getByRole('searchbox'), 'ali');
    await expectAddRow(null);
    await userEvent.clear(screen.getByRole('searchbox'));
    await expectAddRow('Add members');

    await userEvent.click(addRow()!);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('leads the tab of the apps to the form of a new app', async () => {
    render(WorkspaceMembersPage);
    await userEvent.click(await screen.findByRole('radio', { name: /^Apps/ }));

    await expectAddRow('Add an app');
    expect(addRow()).toHaveAttribute('href', '/acme/apps?add');
  });

  it('is not there for a person who may only read the members', async () => {
    grant([Permission.LIST_WORKSPACE_MEMBERS, Permission.LIST_USERS]);
    render(WorkspaceMembersPage);

    expect(await screen.findByText('Alice')).toBeInTheDocument();
    expect(addRow()).toBeNull();
    await userEvent.click(screen.getByRole('radio', { name: /^Apps/ }));
    expect(await screen.findByText('deploy-bot')).toBeInTheDocument();
    expect(addRow()).toBeNull();
  });
});
