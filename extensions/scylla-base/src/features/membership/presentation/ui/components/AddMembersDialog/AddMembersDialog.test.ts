import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import { toast } from 'svelte-sonner';
import userEvent from '@testing-library/user-event';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { expectNoLayoutShift, leaves } from '@test/layout.ts';
import { findFloating, render, withQueryClient, withRegistry } from '@test/render.ts';
import AddMembersDialog from './AddMembersDialog.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const role = (grantName: string, name: string, permissions: string[], level = 'workspace') => ({
  key: grantName,
  name,
  description: '',
  level,
  holder: 'people',
  grantName,
  builtin: true,
  fullControl: false,
  permissions,
  holderCount: 0,
});

let grant: ReturnType<typeof vi.fn>;
let create: ReturnType<typeof vi.fn>;
let listRoles: ReturnType<typeof vi.fn>;
let listProjects: ReturnType<typeof vi.fn>;
let catalog: ReturnType<typeof vi.fn>;
/** Changes the fake answers before the dialog asks for them. */
let beforeRender = () => {};
let teardown: Array<() => void> = [];

const lina = { id: 'u-1', username: 'lina', displayName: 'Lina Moreau', email: 'lina@acme.dev' };
const omar = { id: 'u-2', username: 'omar', displayName: 'Omar Haddad' };

const open = (
  held: string[],
  directory: { canBrowse: boolean } | null = null,
  people: readonly (typeof lina | typeof omar)[] = [lina],
  more: ReturnType<typeof role>[] = [],
  rolesReady: Promise<unknown> = Promise.resolve(),
) => {
  grant = vi.fn().mockResolvedValue(undefined);
  create = vi.fn().mockResolvedValue({ id: 'i-1' });
  listRoles = vi.fn().mockImplementation(async () => {
    await rolesReady;
    return [
      role('member', 'Workspace member', ['pipelines.edit']),
      role('viewer', 'Workspace viewer', ['pipelines.view']),
      ...more,
    ];
  });
  listProjects = vi.fn().mockResolvedValue({
    items: [
      { id: 'p-1', name: 'api' },
      { id: 'p-2', name: 'web' },
    ],
  });
  catalog = vi.fn().mockResolvedValue([]);
  beforeRender();
  const cache = withQueryClient();
  const restore = withRegistry({
    access: {
      accessRepository: {
        grant,
        revoke: vi.fn(),
        check: vi.fn().mockResolvedValue(new Set()),
        heldPermissions: vi.fn().mockResolvedValue(new Set(held)),
      },
    },
    roles: {
      roleRepository: {
        catalog,
        list: listRoles,
      },
    },
    invitation: { invitationRepository: { create } },
    project: {
      projectRepository: {
        getByWorkspaceId: listProjects,
      },
    },
  });
  teardown = [cache.restore, restore];
  return render(AddMembersDialog, {
    open: true,
    onOpenChange: vi.fn(),
    workspaceId: 'w-1',
    workspaceName: 'acme',
    candidates: directory ? [] : people,
    canBrowse: directory?.canBrowse ?? true,
    onAdded: vi.fn(),
  });
};

/** The dialog takes the focus just after it opens: a key sent before that is lost. */
const ready = async () => {
  await screen.findByDisplayValue('Workspace member');
  await vi.waitFor(() =>
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement),
  );
};

/** What a screen reader reads in a row of the list: the avatar is hidden. */
const spokenText = (row: HTMLElement) => {
  const copy = row.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[aria-hidden="true"]').forEach(node => node.remove());
  return copy.textContent.replace(/\s+/g, ' ').trim();
};

const findPerson = async (text: string) => {
  const matches = (await screen.findAllByRole('option', { hidden: true })).filter(
    row => spokenText(row) === text,
  );
  expect(matches).toHaveLength(1);
  return matches[0];
};

beforeEach(() => {
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
});

afterEach(() => {
  teardown.forEach(restore => restore());
  beforeRender = () => {};
  permissionsStore.setState({ permissions: null });
});

describe('AddMembersDialog', () => {
  it('asks for a person on "Add members" while none is chosen, and sends nothing', async () => {
    open(['pipelines.edit']);
    await ready();

    const people = screen.getByLabelText('People');
    await userEvent.click(screen.getByRole('button', { name: 'Add members' }));
    await waitFor(() => expect(people).toHaveFocus());
    expect(people).toHaveAttribute('aria-invalid', 'true');
    expect(people).toHaveAccessibleDescription(/^Add at least one person\./);
    expect(grant).not.toHaveBeenCalled();

    await userEvent.type(people, 'new@acme.dev');
    expect(screen.getByRole('button', { name: 'Add 1 member' })).toBeInTheDocument();
    expect(people).not.toHaveAttribute('aria-invalid');
  });

  it('puts its buttons in the shared footer, with the mark of the tour around Add', async () => {
    open(['pipelines.edit']);
    await ready();

    const footer = screen
      .getByRole('button', { name: 'Cancel' })
      .closest('[data-slot=dialog-footer]');
    const add = screen.getByRole('button', { name: 'Add members' });
    expect(footer).toContainElement(add);
    expect(add.closest('[data-tour=members-submit]')).not.toBeNull();
  });

  it('does not match a candidate with an empty username on an empty field', async () => {
    open(['pipelines.edit'], null, [{ ...lina, username: '' }]);
    await ready();

    expect(screen.getByRole('button', { name: 'Add members' })).toBeInTheDocument();
  });

  it('asks for the project and the role of an empty project row', async () => {
    open(['pipelines.edit']);
    await ready();
    await userEvent.type(screen.getByLabelText('People'), 'lina');
    await userEvent.click(await findPerson('Lina Moreau lina@acme.dev'));
    await userEvent.click(screen.getByRole('button', { name: '+ Add a project role' }));

    await userEvent.click(screen.getByRole('button', { name: 'Add 1 member' }));

    const project = await screen.findByRole('combobox', { name: 'Project' });
    await waitFor(() => expect(project).toHaveFocus());
    expect(project).toHaveAccessibleDescription('Choose a project.');
    expect(screen.getByRole('combobox', { name: 'Project roles' })).toHaveAccessibleDescription(
      'Choose a role.',
    );
    expect(grant).not.toHaveBeenCalled();
  });

  it('opens clean after a close', async () => {
    const view = open(['pipelines.edit']);
    await ready();
    const props = { workspaceId: 'w-1', workspaceName: 'acme', candidates: [lina], canBrowse: true, onAdded: vi.fn(), onOpenChange: vi.fn() };

    await userEvent.type(screen.getByLabelText('People'), 'first@acme.dev{Enter}second@acme.dev');
    expect(screen.getByRole('button', { name: 'Add 2 members' })).toBeEnabled();

    await view.rerender({ ...props, open: false });
    await view.rerender({ ...props, open: true });
    await screen.findByDisplayValue('Workspace member');

    expect(screen.queryByText('first@acme.dev')).not.toBeInTheDocument();
    expect(screen.getByLabelText('People')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Add members' })).toBeInTheDocument();
  });

  it('says that only an email adds someone to a caller who cannot browse', () => {
    open(['pipelines.edit'], { canBrowse: false });

    expect(screen.getByText(/Type an email address to invite someone/)).toBeInTheDocument();
  });

  it('does not say it to a caller who can browse, with no one left to add', () => {
    open(['pipelines.edit'], { canBrowse: true });

    expect(screen.queryByText(/Type an email address to invite someone/)).not.toBeInTheDocument();
  });

  it('gives the workspace role to a person of the directory', async () => {
    open(['pipelines.edit', 'pipelines.view']);
    await ready();

    await userEvent.type(screen.getByLabelText('People'), 'lina');
    await userEvent.click(await findPerson('Lina Moreau lina@acme.dev'));
    await userEvent.click(screen.getByRole('button', { name: 'Add 1 member' }));

    await vi.waitFor(() =>
      expect(grant).toHaveBeenCalledWith({ kind: 'workspace', id: 'w-1' }, 'member', 'u-1'),
    );
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith('1 member added'));
  });

  it('makes an invitation from an email', async () => {
    open(['pipelines.edit', 'pipelines.view']);
    await ready();

    await userEvent.type(screen.getByLabelText('People'), 'new@acme.dev{Enter}');
    await userEvent.click(screen.getByRole('button', { name: 'Add 1 member' }));

    await vi.waitFor(() => expect(create).toHaveBeenCalled());
    expect(grant).not.toHaveBeenCalled();
  });

  it('waits for the roles before an invitation, with no false error on the role', async () => {
    let answer: () => void = () => undefined;
    open(['pipelines.edit'], null, [lina], [], new Promise<void>(resolve => (answer = resolve)));
    await userEvent.type(await screen.findByLabelText('People'), 'new@acme.dev{Enter}');
    const add = screen.getByRole('button', { name: 'Add 1 member' });

    await userEvent.click(add);

    expect(add).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText(/An invitation needs a built-in role/)).not.toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();

    answer();
    await waitFor(() => expect(add).not.toHaveAttribute('aria-busy'));
    await userEvent.click(add);
    await waitFor(() => expect(create).toHaveBeenCalledOnce());
  });

  it('turns the Add button on with a typed email, and shows an Invite row', async () => {
    open(['pipelines.edit', 'pipelines.view']);
    await ready();

    await userEvent.type(screen.getByLabelText('People'), 'new@acme.dev');

    expect(screen.getByRole('button', { name: 'Add 1 member' })).toBeEnabled();
    await findPerson('Invite new@acme.dev');
    await userEvent.click(screen.getByRole('button', { name: 'Add 1 member' }));

    await vi.waitFor(() => expect(create).toHaveBeenCalledTimes(1));
  });

  it('makes one chip per valid email of a paste, and says why for an invalid one', async () => {
    open(['pipelines.edit', 'pipelines.view']);
    await ready();

    await userEvent.click(screen.getByLabelText('People'));
    await userEvent.paste('a@acme.dev, b@acme.dev bad');

    expect(screen.getByText('a@acme.dev')).toBeInTheDocument();
    expect(screen.getByText('b@acme.dev')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add 2 members' })).toBeEnabled();
    expect(screen.getByLabelText<HTMLInputElement>('People').value).toBe('bad');
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByLabelText('People')).toHaveAccessibleDescription(
      /Enter a valid email address\. .*Press Enter, comma or space/,
    );
  });

  it('makes a chip with a space and when the field loses the focus', async () => {
    open(['pipelines.edit', 'pipelines.view']);
    await ready();

    await userEvent.type(screen.getByLabelText('People'), 'a@acme.dev ');
    expect(screen.getByText('a@acme.dev')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('People'), 'b@acme.dev');
    await userEvent.tab();

    expect(screen.getByText('b@acme.dev')).toBeInTheDocument();
  });

  it('keeps the layout still on a press: the chip comes after the click', async () => {
    open(['pipelines.edit', 'pipelines.view']);
    await ready();

    await userEvent.type(screen.getByLabelText('People'), 'a@acme.dev');
    const add = screen.getByRole('button', { name: 'Add 1 member' });
    let chipAtClick = true;
    add.addEventListener('mouseup', () => (chipAtClick = !!screen.queryByText('a@acme.dev')));
    await userEvent.pointer([{ keys: '[MouseLeft>]', target: add }, { keys: '[/MouseLeft]' }]);

    expect(chipAtClick).toBe(false);
    await vi.waitFor(() => expect(create).toHaveBeenCalledOnce());
  });

  it('does not put the role owner in an invitation', async () => {
    open(
      ['pipelines.edit', 'pipelines.view'],
      null,
      [lina],
      [role('owner', 'Workspace owner', [])],
    );
    await ready();

    await userEvent.type(screen.getByLabelText('People'), 'new@acme.dev{Enter}');
    await userEvent.click(screen.getByRole('combobox', { name: 'Workspace role' }));
    await userEvent.click(
      await findFloating(
        'option',
        'Workspace owner Full control of one workspace, also its deletion and its owners.',
      ),
    );

    expect(screen.getByText(/An invitation does not carry the role/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add 1 member' }));
    expect(screen.getByRole('combobox', { name: 'Workspace role' })).toHaveAccessibleDescription(
      'An invitation needs a built-in role that is not Workspace owner.',
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('gives the role owner to a person of the directory', async () => {
    open(
      ['pipelines.edit', 'pipelines.view'],
      null,
      [lina],
      [role('owner', 'Workspace owner', [])],
    );
    await ready();

    await userEvent.type(screen.getByLabelText('People'), 'lina');
    await userEvent.click(await findPerson('Lina Moreau lina@acme.dev'));
    await userEvent.click(screen.getByRole('combobox', { name: 'Workspace role' }));
    await userEvent.click(
      await findFloating(
        'option',
        'Workspace owner Full control of one workspace, also its deletion and its owners.',
      ),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Add 1 member' }));

    await vi.waitFor(() =>
      expect(grant).toHaveBeenCalledWith({ kind: 'workspace', id: 'w-1' }, 'owner', 'u-1'),
    );
  });

  it('starts on a role that the caller can give', async () => {
    open(['pipelines.view']);

    expect(await screen.findByDisplayValue('Workspace viewer')).toBeInTheDocument();
  });

  it('cannot send a role that no one here can give', async () => {
    open([]);
    await screen.findByText('Add members to acme');

    await userEvent.type(screen.getByLabelText('People'), 'lina');
    await userEvent.click(await findPerson('Lina Moreau lina@acme.dev'));

    const add = screen.getByRole('button', { name: 'Add 1 member' });
    expect(add).toHaveAttribute('aria-disabled', 'true');
    expect(add).toHaveAccessibleDescription(
      'You can only give a role when you have all its permissions.',
    );
  });

  describe('the people field', () => {
    const people = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'People' });
    const rows = () => screen.queryAllByRole('option', { hidden: true }).map(spokenText);

    it('shows the focus ring of the field on the box of its chips', () => {
      open(['pipelines.edit']);

      // The field has no ring of its own: with none on the box, the keyboard user sees no focus.
      expect(people()).toHaveClass('focus-visible:ring-0');
      expect(people().parentElement).toHaveClass(
        'focus-within:border-ring',
        'focus-within:ring-[3px]',
        'focus-within:ring-ring/50',
        // Red while the field is wrong, as each other field.
        'has-aria-invalid:focus-within:ring-destructive/20',
      );
    });

    it('shows the directory on a click, before any text', async () => {
      open(['pipelines.edit'], null, [lina, omar]);
      await ready();

      await userEvent.click(people());

      await findPerson('Lina Moreau lina@acme.dev');
      expect(rows()).toEqual(['Lina Moreau lina@acme.dev', 'Omar Haddad']);
    });

    it('finds a person by the handle and by the email, with no accent', async () => {
      open(['pipelines.edit'], null, [lina, { ...omar, displayName: 'Omár Haddad' }]);
      await ready();

      await userEvent.type(people(), 'acme');
      await findPerson('Lina Moreau lina@acme.dev');
      expect(rows()).toEqual(['Lina Moreau lina@acme.dev']);

      await userEvent.clear(people());
      await userEvent.type(people(), 'omar');
      await findPerson('Omár Haddad');
    });

    it('shows a person of the list and of a chip with the avatar of a person', async () => {
      open(['pipelines.edit']);
      await ready();

      await userEvent.click(people());
      const row = await findPerson('Lina Moreau lina@acme.dev');
      expect(row.querySelector('[data-kind]')).toHaveAttribute('data-kind', 'person');
      await userEvent.click(row);

      const remove = screen.getByRole('button', { name: 'Remove Lina Moreau' });
      expect(remove.parentElement?.querySelector('[data-kind]')).toHaveTextContent(/^L$/);
    });

    it('adds the highlighted person on Enter, and clears the text', async () => {
      open(['pipelines.edit']);
      await ready();

      await userEvent.type(people(), 'lin{Enter}');

      expect(screen.getByRole('button', { name: 'Add 1 member' })).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Remove Lina Moreau' })).toBeInTheDocument();
      expect(people().value).toBe('');
      await waitFor(() => expect(people()).toHaveAttribute('aria-expanded', 'false'));
    });

    it('does not offer a person who has a chip, and offers them again after the chip goes', async () => {
      open(['pipelines.edit'], null, [lina, omar]);
      await ready();

      await userEvent.type(people(), 'lin{Enter}');
      await userEvent.click(people());
      await findPerson('Omar Haddad');
      expect(rows()).toEqual(['Omar Haddad']);

      await userEvent.keyboard('{Escape}');
      await userEvent.click(screen.getByRole('button', { name: 'Remove Lina Moreau' }));
      await userEvent.type(people(), 'lin{Enter}');

      expect(screen.getByRole('button', { name: 'Add 1 member' })).toBeEnabled();
    });

    it('adds an email with a comma, also while a row matches', async () => {
      open(['pipelines.edit'], null, [{ ...lina, email: 'lina@acme.dev.fr' }]);
      await ready();

      await userEvent.type(people(), 'lina@acme.dev,');

      expect(screen.getByText('lina@acme.dev')).toBeInTheDocument();
      expect(people().value).toBe('');
    });

    it('keeps the list closed after a comma adds an email, until the next letter', async () => {
      open(['pipelines.edit']);
      await ready();

      await userEvent.type(people(), 'new@acme.dev,');

      expect(people()).toHaveAttribute('aria-expanded', 'false');

      await userEvent.keyboard('lin');

      await findPerson('Lina Moreau lina@acme.dev');
    });

    it('closes only the list on Escape, and then Enter takes the text', async () => {
      open(['pipelines.edit'], null, [{ ...lina, email: 'lina@acme.dev.fr' }]);
      await ready();

      await userEvent.type(people(), 'lina@acme.dev');
      await findPerson('Lina Moreau lina@acme.dev.fr');
      await userEvent.keyboard('{Escape}');

      await waitFor(() => expect(people()).toHaveAttribute('aria-expanded', 'false'));
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      await userEvent.keyboard('{Enter}');

      expect(screen.getByText('lina@acme.dev')).toBeInTheDocument();
    });

    it('says how many people the list does not show', async () => {
      const many = Array.from({ length: 53 }, (_, index) => ({
        id: `u-${index}`,
        username: `user${index}`,
        displayName: `User ${index}`,
        email: `user${index}@acme.dev`,
      }));
      open(['pipelines.edit'], null, many);
      await ready();

      await userEvent.click(people());

      expect(
        await screen.findByText('3 more people. Type to narrow the list.'),
      ).toBeInTheDocument();
      expect(rows()).toHaveLength(50);
    });

    it('points the field at its list only while the list is open', async () => {
      open(['pipelines.edit']);
      await ready();
      expect(people()).not.toHaveAttribute('aria-controls');

      await userEvent.click(people());

      const list = await findFloating('listbox');
      expect(people()).toHaveAttribute('aria-controls', list.id);
    });
  });

  describe('when a list does not load', () => {
    const typeAnEmail = async () => {
      const people = await screen.findByRole('combobox', { name: 'People' });
      await userEvent.type(people, 'new@acme.dev,');
    };
    const add = () => screen.getByRole('button', { name: 'Add 1 member' });

    it('puts one error in the place of the roles, with Add off, then the roles after "Try again"', async () => {
      beforeRender = () => listRoles.mockRejectedValueOnce(new Error('raw text'));
      open(['pipelines.edit']);
      const alert = await screen.findByRole('alert');
      expect(alert).toHaveAttribute('data-size', 'compact');
      expect(alert).toHaveTextContent("We couldn't load the roles");
      for (const label of ['Workspace role', 'What they get']) {
        for (const part of screen.queryAllByText(label)) expect(leaves(part)).toBe(true);
      }

      await typeAnEmail();
      expect(add()).toHaveAttribute('aria-disabled', 'true');
      expect(add()).toHaveAccessibleDescription("We couldn't load the roles");

      await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

      expect(await screen.findByDisplayValue('Workspace member')).toBeInTheDocument();
      expect(leaves(alert)).toBe(true);
      expect(screen.getByRole('button', { name: 'Add 1 member' })).toBeEnabled();
    });

    it('reads again the roles and the catalog with one "Try again"', async () => {
      beforeRender = () => {
        listRoles.mockRejectedValueOnce(new Error('raw text'));
        catalog.mockRejectedValueOnce(new Error('raw text'));
      };
      open(['pipelines.edit']);
      const alert = await screen.findByRole('alert');

      await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

      expect(await screen.findByDisplayValue('Workspace member')).toBeInTheDocument();
      expect(catalog).toHaveBeenCalledTimes(2);
      expect(leaves(alert)).toBe(true);
    });

    it('says that the roles load, not that none matches', async () => {
      open(['pipelines.edit'], null, [lina], [], new Promise(() => {}));
      const field = await screen.findByRole('combobox', { name: 'Workspace role' });

      await userEvent.click(field);

      const line = field.parentElement?.querySelector('[role="status"]');
      await waitFor(() => expect(line).toHaveTextContent('Loading…'));
    });

    it('puts the error of the projects in the place of the project rows, with a way out', async () => {
      beforeRender = () => listProjects.mockRejectedValue(new Error('raw text'));
      open(['pipelines.edit']);
      await ready();
      // No project is asked: the dialog works without the list.
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      await typeAnEmail();

      await userEvent.click(screen.getByRole('button', { name: '+ Add a project role' }));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent("We couldn't load the projects");
      expect(screen.queryByRole('combobox', { name: 'Project' })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Add 1 member' }));
      await waitFor(() => expect(alert).toContainElement(document.activeElement as HTMLElement));

      await userEvent.click(within(alert).getByRole('button', { name: 'Continue with no project role' }));
      expect(leaves(alert)).toBe(true);
      expect(screen.getByRole('button', { name: 'Add 1 member' })).toBeEnabled();
    });
  });

  it('finds a project by its name for a project role', async () => {
    open(['pipelines.edit']);
    await ready();

    await userEvent.click(screen.getByRole('button', { name: '+ Add a project role' }));
    const project = screen.getByRole<HTMLInputElement>('combobox', { name: 'Project' });
    await userEvent.type(project, 'we');
    await findFloating('option', 'web');
    expect(screen.queryAllByRole('option', { hidden: true })).toHaveLength(1);
    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(project.value).toBe('web'));
  });

  it('keeps the room of what the person gets, before the roles load and after', async () => {
    let arrive: (value?: unknown) => void = () => undefined;
    open(['pipelines.edit'], null, [lina], [], new Promise(resolve => (arrive = resolve)));
    const part = document.querySelector<HTMLElement>('[data-part="roles-summary"]')!;
    expect(part).toHaveClass('min-h-12', 'sm:min-h-8');
    expect(within(part).getByRole('status', { name: 'Loading…' })).toBeInTheDocument();

    await expectNoLayoutShift(
      async () => {
        arrive();
        await ready();
      },
      part,
      { within: screen.getByRole('dialog'), checkContent: false, align: 'end' },
    );

    expect(within(part).queryByRole('status')).not.toBeInTheDocument();
    const text = part.querySelector('p')!;
    expect(text.textContent).not.toBe('');
    // Many roles can take more lines than the room: the text shows whole, the dialog grows.
    expect(text.className).not.toMatch(/line-clamp|truncate/);
    expect(part.className).not.toMatch(/overflow|(^|\s)(sm:)?h-/);
  });

  describe('with a workspace role and a project role that have the same grant name', () => {
    const sameName = (workspace: string[], project: string[]) => [
      { ...role('admin', 'Workspace admin', workspace), key: 'admin' },
      { ...role('admin', 'Project admin', project, 'project'), key: 'project-admin' },
    ];
    const pickProjectAdmin = async () => {
      await userEvent.click(screen.getByRole('button', { name: '+ Add a project role' }));
      await userEvent.type(screen.getByRole('combobox', { name: 'Project' }), 'api');
      await findFloating('option', 'api');
      await userEvent.keyboard('{Enter}');
      await userEvent.type(screen.getByRole('combobox', { name: 'Project roles' }), 'project admin');
      await waitFor(() =>
        expect(screen.getAllByRole('option', { hidden: true })).toHaveLength(1),
      );
      await userEvent.keyboard('{Enter}');
    };

    it('sends the project role that the caller can give, not locked by the workspace role', async () => {
      open(
        ['pipelines.edit', 'pipelines.view'],
        null,
        [lina],
        sameName(['pipelines.edit', 'members.manage'], ['pipelines.view']),
      );
      await ready();
      await userEvent.type(screen.getByLabelText('People'), 'lina');
      await userEvent.click(await findPerson('Lina Moreau lina@acme.dev'));
      await pickProjectAdmin();

      const add = screen.getByRole('button', { name: 'Add 1 member' });
      expect(add).toBeEnabled();
      await userEvent.click(add);
      await vi.waitFor(() =>
        expect(grant).toHaveBeenCalledWith({ kind: 'project', id: 'p-1' }, 'admin', 'u-1'),
      );
    });

    it('lists only the chosen roles in all the permissions', async () => {
      open(
        ['pipelines.edit', 'pipelines.view'],
        null,
        [lina],
        sameName(['pipelines.edit'], ['pipelines.view']),
      );
      await ready();
      await pickProjectAdmin();
      await userEvent.click(screen.getByRole('button', { name: 'See all permissions' }));

      const items = screen.getAllByRole('listitem').map(item => item.textContent);
      expect(items).toEqual(['Workspace member: pipelines.edit', 'Project admin: pipelines.view']);
    });
  });
});
