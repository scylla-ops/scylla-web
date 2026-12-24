import { describe, it, expect, vi, beforeAll, beforeEach, afterEach, type Mock } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import type { MemberEntity, MemberRoleEntity } from '@base/features/access';
import { getQueryClient, navigateTo, type WidgetInjection } from '@scylla/core-sdk';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { addRow, expectAddRow } from '@test/add-row.ts';
import { entersWith } from '@test/layout.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { render, withQueryClient, withRegistry, withWidgetInjections } from '@test/render.ts';
import { membershipPoints } from '@base/features/membership/presentation/membership.points.ts';
import ProjectMembersPage from './ProjectMembers.page.svelte';

const probe = () => import('./ProjectMembersProbe.fixture.svelte');

beforeAll(async () => {
  await probe();
});

const role = (overrides: Partial<MemberRoleEntity>): MemberRoleEntity => ({
  scopeKind: 'project',
  scopeId: 'project-1',
  scopeName: 'Web',
  role: 'editor',
  roleKey: 'project-editor',
  roleName: 'Project editor',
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

const inWorkspace = {
  scopeKind: 'workspace',
  scopeId: 'org-1',
  scopeName: 'Acme',
  role: 'viewer',
  roleKey: 'workspace-viewer',
  roleName: 'Workspace viewer',
} as const;

let teardown: Array<() => void> = [];
let listMembers: Mock<() => Promise<MemberEntity[]>>;
let revokeRole: Mock<() => Promise<void>>;
let listRoles: Mock<() => Promise<unknown[]>>;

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

const setUp = (injection?: WidgetInjection) => {
  if (injection) teardown.push(withWidgetInjections({ 'ee-members': injection }));
  render(ProjectMembersPage, { projectId: 'project-1' });
};

beforeEach(() => {
  listMembers = vi.fn<() => Promise<MemberEntity[]>>().mockResolvedValue([
    member('user-1', 'Alice', [role({}), role(inWorkspace)]),
    member('user-2', 'Bob', [role(inWorkspace)]),
  ]);
  revokeRole = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  listRoles = vi.fn<() => Promise<unknown[]>>().mockResolvedValue([]);

  const cache = withQueryClient();
  const restoreRegistry = withRegistry({
    access: {
      accessRepository: {
        listMembers,
        grant: vi.fn(),
        revoke: revokeRole,
        check: vi.fn().mockResolvedValue(new Set()),
        heldPermissions: vi.fn().mockResolvedValue(new Set()),
      },
    },
    roles: {
      roleRepository: {
        catalog: vi.fn().mockResolvedValue([]),
        list: listRoles,
      },
    },
  });
  teardown = [cache.restore, restoreRegistry];

  contextStore.setState({
    workspace: { id: 'org-1', name: 'Acme', slug: 'acme' },
    project: { id: 'project-1', name: 'Web' },
  });
  grant('all');
});

afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

describe('ProjectMembersPage on a phone', () => {
  beforeEach(() => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('max-width'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });

  it('shows each member as a card, with its action', async () => {
    render(ProjectMembersPage, { projectId: 'project-1' });
    await screen.findByText('Alice');

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    const [alice, bob] = screen.getAllByRole('article');
    expect(within(alice).getByText('Alice')).toBeInTheDocument();
    expect(within(bob).getByRole('button', { name: 'Change in Acme' })).toBeInTheDocument();

    await userEvent.click(within(alice).getByRole('button', { name: 'Change roles' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });
});

describe('ProjectMembersPage', () => {
  it('renders nothing without a project id', () => {
    render(ProjectMembersPage);

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows the roles here and where they come from', async () => {
    setUp();

    const alice = (await screen.findByText('Alice')).closest('tr') as HTMLElement;
    expect(within(alice).getByText('Project editor')).toBeInTheDocument();
    expect(within(alice).getByText('Workspace viewer')).toBeInTheDocument();
    expect(within(alice).getByText('Web')).toBeInTheDocument();
    expect(within(alice).getByText('Acme')).toBeInTheDocument();
  });

  it('gives each row the height of a list row, also with roles from above only', async () => {
    setUp();

    expect((await screen.findByText('Alice')).closest('tr')).toHaveClass('h-14');
    expect(screen.getByText('Bob').closest('tr')).toHaveClass('h-14', '[&>td]:bg-muted/50');
  });

  it('sends a role from above to the place where it is given', async () => {
    setUp();

    const bob = (await screen.findByText('Bob')).closest('tr') as HTMLElement;
    expect(within(bob).getByRole('button', { name: 'Change in Acme' })).toBeInTheDocument();
  });

  it('gives no link to the workspace members to a user who may not open them', async () => {
    grant([Permission.LIST_PROJECT_MEMBERS, Permission.MANAGE_PROJECT_GRANTS]);
    setUp();

    const bob = (await screen.findByText('Bob')).closest('tr') as HTMLElement;
    expect(within(bob).queryByRole('button', { name: 'Change in Acme' })).not.toBeInTheDocument();
    expect(within(bob).queryByRole('button', { name: 'Change roles' })).not.toBeInTheDocument();
  });

  it('lets a manager change only the roles of the project', async () => {
    setUp();

    const alice = (await screen.findByText('Alice')).closest('tr') as HTMLElement;
    const bob = (await screen.findByText('Bob')).closest('tr') as HTMLElement;
    expect(within(alice).getByRole('button', { name: 'Change roles' })).toBeInTheDocument();
    expect(within(bob).queryByRole('button', { name: 'Change roles' })).not.toBeInTheDocument();
  });

  it('gives one text button of 28 px to each row, in a column named for the screen readers', async () => {
    setUp();

    const alice = (await screen.findByText('Alice')).closest('tr') as HTMLElement;
    const bob = (await screen.findByText('Bob')).closest('tr') as HTMLElement;
    for (const button of [
      within(alice).getByRole('button', { name: 'Change roles' }),
      within(bob).getByRole('button', { name: 'Change in Acme' }),
    ]) {
      expect(button).toHaveAttribute('data-variant', 'ghost');
      expect(button).toHaveAttribute('data-size', 'sm');
    }
    const header = screen.getByRole('columnheader', { name: 'Actions' });
    expect(within(header).getByText('Actions')).toHaveClass('sr-only');
  });

  it('says that a project role needs a role in the workspace', async () => {
    setUp();

    expect(
      await screen.findByText('A project role needs a role in Acme first'),
    ).toBeInTheDocument();
  });

  it('has the title "Members", as the page of the members of the workspace', () => {
    setUp();

    expect(screen.getByRole('heading', { level: 1, name: 'Members' })).toBeInTheDocument();
  });

  it('disables adding without MANAGE_PROJECT_GRANTS', async () => {
    grant([Permission.LIST_PROJECT_MEMBERS]);
    setUp();
    await screen.findByText('Alice');

    expect(screen.getByRole('button', { name: 'Add members' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('gives the project, the right to manage and the member count to its zone', async () => {
    setUp([membershipPoints.projectSection.inject({ component: probe })]);

    expect(await screen.findByTestId('project-members-probe')).toHaveTextContent(
      'org-1|project-1|2|true',
    );
  });

  it('shows a removed role at once in the dialog, and shows the roles from above as read only', async () => {
    let aliceRoles: MemberRoleEntity[] = [role({}), role(inWorkspace)];
    listMembers.mockImplementation(() => Promise.resolve([member('user-1', 'Alice', aliceRoles)]));
    revokeRole.mockImplementation(() => {
      aliceRoles = [role(inWorkspace)];
      return Promise.resolve();
    });
    setUp();
    const alice = (await screen.findByText('Alice')).closest('tr') as HTMLElement;

    await userEvent.click(within(alice).getByRole('button', { name: 'Change roles' }));
    const dialog = await screen.findByRole('dialog');
    const row = await within(dialog).findByRole('checkbox', { name: 'Project editor' });
    expect(within(dialog).queryByRole('checkbox', { name: 'Workspace viewer' })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Change in Acme' })).toBeInTheDocument();
    await userEvent.click(row);

    await vi.waitFor(() =>
      expect(within(dialog).queryByRole('checkbox', { name: 'Project editor' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('dialog')).toHaveTextContent('Change the roles of Alice');
  });

  describe('a change of a role when the refresh of the members fails', () => {
    const projectRole = (key: string, name: string, grantName: string) => ({
      key,
      name,
      description: '',
      level: 'project',
      holder: 'people',
      grantName,
      builtin: false,
      fullControl: false,
      permissions: [],
      holderCount: 0,
    });

    const aliceRow = () => screen.getByText('Alice').closest('tr') as HTMLElement;
    const openRoles = async () => {
      // A change reads the permissions again: the fake server gives none.
      grant('all');
      await userEvent.click(
        await within(aliceRow()).findByRole('button', { name: 'Change roles' }),
      );
      const dialog = await screen.findByRole('dialog');
      return (name: string) => within(dialog).findByRole('checkbox', { name });
    };

    beforeEach(() => {
      listRoles.mockResolvedValue([
        projectRole('project-editor', 'Project editor', 'editor'),
        projectRole('tester', 'Tester', 'tester'),
      ]);
      listMembers
        .mockResolvedValueOnce([
          member('user-1', 'Alice', [
            role({}),
            role({ role: 'tester', roleKey: 'tester', roleName: 'Tester' }),
          ]),
        ])
        .mockRejectedValue(new ScyllaError('down', { code: 'UNAVAILABLE' }));
    });

    it('shows a role as taken back, in the dialog, after a close and in the row', async () => {
      setUp();
      await screen.findByText('Alice');
      const box = await openRoles();
      expect(await box('Tester')).toBeChecked();

      await userEvent.click(await box('Tester'));
      await vi.waitFor(() => expect(listMembers.mock.calls.length).toBeGreaterThan(1));
      await vi.waitFor(async () =>
        expect(await box('Tester')).not.toHaveAttribute('aria-readonly', 'true'),
      );

      expect(await box('Tester')).not.toBeChecked();
      expect(within(aliceRow()).queryByText('Tester')).not.toBeInTheDocument();

      await userEvent.keyboard('{Escape}');
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      const again = await openRoles();
      expect(await again('Tester')).not.toBeChecked();
      expect(await again('Project editor')).toBeChecked();
    });

    it('shows a role as given, in the dialog, after a close and in the row', async () => {
      listMembers.mockReset();
      listMembers
        .mockResolvedValueOnce([member('user-1', 'Alice', [role({})])])
        .mockRejectedValue(new ScyllaError('down', { code: 'UNAVAILABLE' }));
      setUp();
      await screen.findByText('Alice');
      const box = await openRoles();

      await userEvent.click(await box('Tester'));
      await vi.waitFor(() => expect(listMembers.mock.calls.length).toBeGreaterThan(1));
      await vi.waitFor(async () =>
        expect(await box('Tester')).not.toHaveAttribute('aria-readonly', 'true'),
      );

      expect(await box('Tester')).toBeChecked();
      expect(within(aliceRow()).getByText('Tester')).toBeInTheDocument();

      await userEvent.keyboard('{Escape}');
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(await (await openRoles())('Tester')).toBeChecked();
    });
  });

  it('keeps the name in the title of the roles dialog while it closes', async () => {
    setUp();
    const alice = (await screen.findByText('Alice')).closest('tr') as HTMLElement;
    await userEvent.click(within(alice).getByRole('button', { name: 'Change roles' }));
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('checkbox', { name: 'Project editor' });
    const text = dialog.textContent;

    await userEvent.keyboard('{Escape}');

    expect(text).toContain('Change the roles of Alice');
    expect(dialog.textContent).toBe(text);
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  describe('the empty list', () => {
    const emptyState = async () =>
      (await screen.findByText('Nobody has access to this project yet.')).closest<HTMLElement>(
        '[data-slot="empty-state"]',
      )!;

    beforeEach(() => listMembers.mockResolvedValue([]));

    it('offers "Add members" in the empty list, and it opens the chooser of a member', async () => {
      setUp();

      await userEvent.click(within(await emptyState()).getByRole('button', { name: 'Add members' }));

      expect(await screen.findByRole('combobox', { name: 'Member' })).toBeInTheDocument();
    });

    it('shows no add action in the empty list without MANAGE_PROJECT_GRANTS', async () => {
      grant([Permission.LIST_PROJECT_MEMBERS]);
      setUp();

      expect(within(await emptyState()).queryByRole('button')).not.toBeInTheDocument();
    });
  });

  describe('a list that does not load', () => {
    it('shows the error with a retry, and not an empty list', async () => {
      listMembers.mockRejectedValue(new Error('raw text'));
      setUp();

      const alert = await screen.findByRole('alert');
      expect(within(alert).getByText("We couldn't load the members")).toBeInTheDocument();
      expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
      expect(document.querySelector('[data-slot="empty-state"]')).not.toBeInTheDocument();
      // The one add button is the one of the header.
      expect(screen.getAllByRole('button', { name: 'Add members' })).toHaveLength(1);
    });

    it('keeps the list when a refresh fails', async () => {
      setUp();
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
      setUp();

      const alert = await screen.findByRole('alert');
      expect(within(alert).getByText(error.userMessage())).toBeInTheDocument();
      expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    });

    it('keeps the error in place while "Try again" runs, also when it fails, then shows the list', async () => {
      listMembers.mockRejectedValue(new Error('raw text'));
      setUp();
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

  describe('the add link of the search bar', () => {
    let navigator: ReturnType<typeof installTestNavigator>;

    afterEach(() => navigator.restore());

    it('opens the chooser of a member with ?add', async () => {
      navigator = installTestNavigator({ pathname: '/acme/projects/project-1/members', search: '?add' });
      setUp();

      expect(await screen.findByRole('combobox', { name: 'Member' })).toBeInTheDocument();
    });

    it('opens the chooser again on the open page', async () => {
      navigator = installTestNavigator({ pathname: '/acme/projects/project-1/members' });
      setUp();
      await screen.findByText('Alice');
      expect(screen.queryByRole('combobox', { name: 'Member' })).not.toBeInTheDocument();

      for (let press = 0; press < 2; press++) {
        navigateTo('/acme/projects/project-1/members?add');
        expect(await screen.findByRole('combobox', { name: 'Member' })).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        await vi.waitFor(() =>
          expect(screen.queryByRole('combobox', { name: 'Member' })).not.toBeInTheDocument(),
        );
      }
    });

    it('opens nothing with ?add without MANAGE_PROJECT_GRANTS', async () => {
      grant([Permission.LIST_PROJECT_MEMBERS]);
      navigator = installTestNavigator({ pathname: '/acme/projects/project-1/members', search: '?add' });
      setUp();
      await screen.findByText('Alice');

      expect(screen.queryByRole('combobox', { name: 'Member' })).not.toBeInTheDocument();
    });
  });
});

describe('the end of the list', () => {
  it('opens the choice of a member, with the focus in it', async () => {
    setUp();
    await expectAddRow('Add members');

    await userEvent.click(addRow()!);

    await vi.waitFor(() => expect(document.activeElement).toHaveAttribute('role', 'combobox'));
    await expectAddRow(null);
  });

  it('is not there for a person who may only read the members', async () => {
    grant([Permission.LIST_PROJECT_MEMBERS]);
    setUp();

    expect(await screen.findByText('Alice')).toBeInTheDocument();
    expect(addRow()).toBeNull();
  });
});
