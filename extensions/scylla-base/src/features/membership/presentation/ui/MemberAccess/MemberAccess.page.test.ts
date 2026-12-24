import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import type { MemberEntity } from '@base/features/access';
import { getQueryClient } from '@scylla/core-sdk';
import { leaves } from '@test/layout.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { findFloating, render, withQueryClient, withRegistry } from '@test/render.ts';
import MemberAccessPage from './MemberAccess.page.svelte';

const bob: MemberEntity = {
  actorId: 'user-2',
  actorKind: 'user',
  displayName: 'Bob',
  handle: 'bob',
  runner: false,
  roles: [
    {
      scopeKind: 'workspace',
      scopeId: 'org-1',
      scopeName: 'Acme',
      role: 'member',
      roleKey: 'workspace-member',
      roleName: 'Workspace member',
    },
  ],
};

let teardown: Array<() => void> = [];
let navigate: ReturnType<typeof installTestNavigator>['navigate'];
let memberAccess: ReturnType<typeof vi.fn>;
let catalog: ReturnType<typeof vi.fn>;
let current: MemberEntity | undefined;
let me: { id: string; username: string };

beforeEach(() => {
  current = bob;
  me = { id: 'user-1', username: 'alice' };
  const navigator = installTestNavigator({
    pathname: '/acme/access/members/user-2',
    params: { actorId: 'user-2' },
  });
  navigate = navigator.navigate;
  memberAccess = vi.fn(() =>
    Promise.resolve({ member: current, sources: new Map<string, never>() }),
  );

  catalog = vi.fn().mockResolvedValue([]);

  const cache = withQueryClient();
  const restoreRegistry = withRegistry({
    access: {
      accessRepository: {
        memberAccess,
        grant: vi.fn(),
        revoke: vi.fn(() => {
          current = undefined;
          return Promise.resolve();
        }),
        check: vi.fn().mockResolvedValue(new Set()),
        heldPermissions: vi.fn().mockResolvedValue(new Set()),
      },
    },
    roles: {
      roleRepository: {
        catalog,
        list: vi.fn().mockResolvedValue([]),
      },
    },
    user: { userRepository: { getMe: vi.fn(() => Promise.resolve(me)) } },
    project: {
      projectRepository: {
        lookup: vi.fn().mockResolvedValue({ items: [] }),
        getByWorkspaceId: vi.fn().mockResolvedValue({
          items: [
            { id: 'p-1', name: 'api' },
            { id: 'p-2', name: 'web' },
          ],
        }),
      },
    },
  });
  teardown = [navigator.restore, cache.restore, restoreRegistry];

  contextStore.setState({
    workspace: { id: 'org-1', name: 'Acme', slug: 'acme' },
    project: { id: null, name: null },
  });
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
});

afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

describe('MemberAccessPage', () => {
  it('shapes the loading state as the page: the header, the roles, then the table of the permissions', () => {
    memberAccess.mockReturnValue(new Promise(() => {}));
    render(MemberAccessPage);

    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    expect(screen.getAllByRole('status')).toHaveLength(1);
    // The table: its header, then eight rows of 56 px.
    expect(skeleton.querySelector('[data-part="member-skeleton-header"]')).toBeInTheDocument();
    expect(skeleton.querySelectorAll('[data-part="member-skeleton-row"]')).toHaveLength(8);
    expect(skeleton.querySelector('[data-part="member-skeleton-roles"]')).toBeInTheDocument();
  });

  it('ends with a space under the last card, above a floating button at the bottom right', async () => {
    const { container } = render(MemberAccessPage);

    await screen.findByRole('button', { name: 'Change roles' });

    expect(container.firstElementChild).toHaveClass('pb-20');
  });

  it('fades the access in one time when it comes: its parts have no motion of their own', async () => {
    const { container } = render(MemberAccessPage);
    await screen.findByRole('button', { name: 'Change roles' });

    await waitFor(() => {
      const animated = vi.mocked(Element.prototype.animate).mock.contexts as Element[];
      const inPage = animated.filter(element => container.contains(element));
      expect(inPage).toEqual([container.querySelector('header')?.nextElementSibling]);
    });
  });

  it('keeps the header on an error, with the kind of the page as its title and no action', async () => {
    memberAccess.mockRejectedValue(new Error('raw text'));
    render(MemberAccessPage);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Member' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change roles' })).not.toBeInTheDocument();
  });

  it('starts with the header of the member, with no link back to the list', async () => {
    const { container } = render(MemberAccessPage);

    await screen.findByRole('button', { name: 'Change roles' });

    expect(container.firstElementChild?.firstElementChild?.tagName).toBe('HEADER');
    expect(screen.queryByRole('button', { name: 'Members' })).not.toBeInTheDocument();
  });

  it('keeps the dialog open when the last role goes, and goes to the list on close', async () => {
    render(MemberAccessPage);

    await userEvent.click(await screen.findByRole('button', { name: 'Change roles' }));
    const dialog = await screen.findByRole('dialog');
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
    expect(navigate).not.toHaveBeenCalled();

    await userEvent.keyboard('{Escape}');

    expect(navigate).toHaveBeenCalledWith('/acme/access/members', undefined);
  });
});

describe('MemberAccess when a read fails', () => {
  const areas = [
    {
      id: 'pipelines',
      level: 'project',
      machine: false,
      permissions: [{ id: 'pipelines.view', action: 'view', dependsOn: [], implicit: false }],
    },
  ];

  it('keeps the page when a refresh fails', async () => {
    catalog.mockResolvedValue(areas);
    render(MemberAccessPage);
    const title = await screen.findByRole('heading', { level: 1, name: 'Bob' });
    const table = await screen.findByRole('table');
    memberAccess.mockRejectedValue(new Error('raw text'));
    catalog.mockRejectedValue(new Error('raw text'));

    await getQueryClient().refetchQueries();

    expect(memberAccess).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Bob' })).toBe(title);
    expect(screen.getByRole('table')).toBe(table);
  });

  it('keeps the same error while "Try again" runs, then shows the member', async () => {
    memberAccess.mockRejectedValue(new Error('raw text'));
    render(MemberAccessPage);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("We couldn't load this member");

    let arrive: (value: unknown) => void = () => undefined;
    memberAccess.mockReturnValue(new Promise(resolve => (arrive = resolve)));
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(screen.getByRole('alert')).toBe(alert);
    expect(screen.queryByRole('status', { name: 'Loading…' })).not.toBeInTheDocument();

    arrive({ member: bob, sources: new Map() });
    expect(await screen.findByRole('heading', { level: 1, name: 'Bob' })).toBeInTheDocument();
  });

  it('shows the member while the permissions load, with a skeleton in the place of the table', async () => {
    catalog.mockReturnValue(new Promise(() => {}));
    render(MemberAccessPage);

    expect(await screen.findByRole('heading', { level: 1, name: 'Bob' })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Loading…' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows the error of the permissions in the place of the table, then the table', async () => {
    catalog.mockRejectedValue(new Error('raw text'));
    render(MemberAccessPage);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('data-size', 'compact');
    expect(alert).toHaveTextContent("We couldn't load the permissions");
    expect(screen.getByRole('heading', { level: 1, name: 'Bob' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    catalog.mockResolvedValue(areas);
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(leaves(alert)).toBe(true);
  });
});

describe('MemberAccess roles dialog', () => {
  it('keeps the name in the title of the roles dialog while it closes', async () => {
    render(MemberAccessPage);
    await userEvent.click(await screen.findByRole('button', { name: 'Change roles' }));
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('checkbox', { name: 'Workspace member' });
    const text = dialog.textContent;

    await userEvent.keyboard('{Escape}');

    expect(text).toContain('Change the roles of Bob');
    expect(dialog.textContent).toBe(text);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});

describe('MemberAccess header', () => {
  it('shows a person as the title of the page, with the handle', async () => {
    render(MemberAccessPage);

    expect(await screen.findByRole('heading', { level: 1, name: 'Bob' })).toBeInTheDocument();
    expect(screen.getByText('@bob')).toBeInTheDocument();
  });

  it('shows a runner with the avatar and the badge of a runner', async () => {
    current = { ...bob, actorKind: 'app', displayName: 'build-runner-01', handle: '', runner: true };
    const { container } = render(MemberAccessPage);

    const title = await screen.findByRole('heading', { level: 1, name: 'build-runner-01' });
    expect(title.parentElement).toHaveTextContent('Runner');
    expect(container.querySelector('header [data-kind]')).toHaveAttribute('data-kind', 'runner');
  });

  it('marks the reader with "You"', async () => {
    me = { id: 'user-2', username: 'bob' };
    render(MemberAccessPage);

    await screen.findByRole('heading', { level: 1, name: 'Bob' });
    expect(await screen.findByText('You')).toBeInTheDocument();
  });
});

describe('MemberAccess scope', () => {
  const scope = () =>
    screen.findByRole<HTMLInputElement>('combobox', { name: 'The scope of the access' });

  it('starts on the workspace, and finds a project by its name', async () => {
    render(MemberAccessPage);
    const field = await scope();
    expect(field.value).toContain('Acme');

    await userEvent.type(field, 'web{Enter}');

    await waitFor(() =>
      expect(memberAccess).toHaveBeenLastCalledWith('user-2', { kind: 'project', id: 'p-2' }),
    );
    expect((await scope()).value).toContain('web');
  });

  it('goes back to the workspace with the keyboard: its row has a value that Enter can pick', async () => {
    render(MemberAccessPage);
    await userEvent.type(await scope(), 'web{Enter}');
    // The page shows a skeleton while it reads the new scope: the field is a new element.
    await waitFor(() =>
      expect(memberAccess).toHaveBeenLastCalledWith('user-2', { kind: 'project', id: 'p-2' }),
    );

    const field = await scope();
    await userEvent.clear(field);
    await userEvent.type(field, 'acme');
    await findFloating('option', 'Workspace · Acme');
    await userEvent.keyboard('{Enter}');

    await waitFor(() =>
      expect(memberAccess).toHaveBeenLastCalledWith('user-2', { kind: 'workspace', id: 'org-1' }),
    );
  });
});
