import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { installTestNavigator } from '@test/navigator.ts';
import { focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';

const findMenuItem = async (text: string) => {
  let item: HTMLElement | undefined;
  await waitFor(() => {
    item = screen
      .getAllByRole('menuitem', { hidden: true })
      .find(element => element.textContent?.includes(text));
    expect(item).toBeDefined();
  });
  return item as HTMLElement;
};
import {
  loadAddWorkspaceDialog,
  loadWorkspaceList,
  loadWorkspaceRowDialogs,
} from '@base/features/workspace';
import { keepFocusInPage } from '@scylla/ui';
import InSidebar from '@base/shell/presentation/layout/ui/__test__/InSidebar.fixture.svelte';
import WorkspaceSelector from './WorkspaceSelector.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

let teardown: Array<() => void> = [];
let navigator: ReturnType<typeof installTestNavigator>;

const TWO = [
  { id: 'org-1', name: 'Acme Corp', slug: 'acme-corp' },
  { id: 'org-2', name: 'Globex Inc', slug: 'globex-inc' },
];
let mine = TWO;
/** The names that the server allows on each workspace. */
let allowed: readonly string[] = [];
let remove: ReturnType<typeof vi.fn>;

const grant = (...permissions: Permission[]) =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        { scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'restricted', permissions } },
      ],
    },
  });

beforeAll(async () => {
  await Promise.all([loadWorkspaceList(), loadAddWorkspaceDialog(), loadWorkspaceRowDialogs()]);
});

beforeEach(() => {
  navigator = installTestNavigator();
  const cache = withQueryClient();
  mine = TWO;
  allowed = [];
  remove = vi.fn().mockResolvedValue(undefined);
  const check = (_object: unknown, names: string[]) =>
    Promise.resolve(new Set(names.filter(name => allowed.includes(name))));
  const getMine = () => Promise.resolve(mine);
  const create = (name: string) => Promise.resolve({ id: 'org-3', name, slug: name.toLowerCase() });
  // The workspace of another user, that an instance admin opens: it is not in its list.
  const getById = (id: string) =>
    Promise.resolve({
      id,
      name: 'Personal',
      slug: 'personal-alice',
      icon: { kind: 'glyph', name: 'rocket', color: 'chart-3' },
    });
  teardown = [
    cache.restore,
    withRegistry({
      workspace: { workspaceRepository: { getMine, create, getById, delete: remove } },
      access: { accessRepository: { check } },
    }),
  ];
  contextStore.setState({ workspace: { id: 'org-1', name: 'Acme Corp', slug: 'acme-corp' } });
  permissionsStore.setState({ permissions: null });
});

afterEach(() => {
  teardown.forEach(restore => restore());
  navigator.restore();
});

describe('WorkspaceSelector', () => {
  describe('the icons of the workspaces', () => {
    it('shows the icon of the active workspace on the switcher, and the icon of each row', async () => {
      mine = [
        {
          ...TWO[0],
          icon: { kind: 'glyph', name: 'rocket', color: 'chart-2' },
        } as (typeof TWO)[number],
        TWO[1],
      ];
      const user = userEvent.setup();
      render(InSidebar, { component: WorkspaceSelector });

      const switcher = screen.getByRole('button', { name: /Acme Corp/ });
      // A new icon grows in over the old one: the last one is the icon of now.
      await waitFor(() =>
        expect(
          [...switcher.querySelectorAll('[data-slot="entity-icon"] svg')].at(-1)?.getAttribute('stroke'),
        ).toBe('var(--chart-2)'),
      );
      await user.click(switcher);
      const acme = await findMenuItem('Acme Corp');
      const globex = await findMenuItem('Globex Inc');
      expect(acme.querySelector('[data-slot="entity-icon"] svg')).toHaveAttribute(
        'stroke',
        'var(--chart-2)',
      );
      // No icon: a building in grey.
      expect(globex.querySelector('[data-slot="entity-icon"] svg')).toHaveAttribute(
        'stroke',
        'var(--muted-foreground)',
      );
    });
  });

  it('shows the icon of the workspace of another user that an admin opens', async () => {
    contextStore.setState({ workspace: { id: 'org-9', name: 'Personal', slug: 'personal-alice' } });
    render(InSidebar, { component: WorkspaceSelector });

    const switcher = screen.getByRole('button', { name: /Personal/ });
    await waitFor(() =>
      expect(
        [...switcher.querySelectorAll('[data-slot="entity-icon"] svg')].at(-1)?.getAttribute('stroke'),
      ).toBe('var(--chart-3)'),
    );
  });

  describe('the filter field', () => {
    const SIX = [
      ...TWO,
      ...['Initech', 'Hooli', 'Umbrella', 'Stark Industries'].map((name, index) => ({
        id: `org-${index + 3}`,
        name,
        slug: name.toLowerCase().replace(' ', '-'),
      })),
    ];
    // By its placeholder: the list has no position in jsdom, so its fields have no accessible name.
    const filterField = () => screen.findByPlaceholderText<HTMLInputElement>('Find a workspace');
    /** The body takes clicks again just after the menu goes. */
    const closed = (field: HTMLElement) =>
      waitFor(() => {
        expect(field).not.toBeInTheDocument();
        expect(document.body.style.pointerEvents).not.toBe('none');
      });
    const items = () =>
      screen.getAllByRole('menuitem', { hidden: true }).map(item => item.textContent.trim());

    const open = async () => {
      const user = userEvent.setup();
      render(InSidebar, { component: WorkspaceSelector });
      await user.click(screen.getByRole('button', { name: /Acme Corp/ }));
      const field = await filterField();
      await focusSettled();
      return { user, field };
    };

    beforeEach(() => {
      mine = SIX;
    });

    it('does not show for a short list', async () => {
      mine = TWO;
      const user = userEvent.setup();
      render(InSidebar, { component: WorkspaceSelector });

      await user.click(screen.getByRole('button', { name: /Acme Corp/ }));
      await findMenuItem('Globex Inc');

      expect(screen.queryByRole('searchbox', { hidden: true })).not.toBeInTheDocument();
    });

    it('holds the focus when the menu opens, also on the next open', async () => {
      const { user, field } = await open();
      expect(field).toHaveFocus();

      await user.keyboard('{Escape}');
      await closed(field);
      await user.click(screen.getByRole('button', { name: /Acme Corp/ }));

      const again = await filterField();
      await focusSettled();
      expect(again).toHaveFocus();
    });

    it('keeps the letters in the field and narrows the rows', async () => {
      const { user, field } = await open();

      await user.keyboard('hoo');

      expect(field).toHaveFocus();
      expect(field.value).toBe('hoo');
      expect(items()).toEqual(['Hooli']);
    });

    it('opens the first match on Enter, and the menu closes', async () => {
      const { user, field } = await open();

      await user.keyboard('umb{Enter}');

      expect(navigator.navigate).toHaveBeenCalledWith('/umbrella/dashboard', undefined);
      await closed(field);
    });

    it('opens no row on Enter with no text', async () => {
      const { user } = await open();

      await user.keyboard('{Enter}');

      expect(navigator.navigate).not.toHaveBeenCalled();
    });

    it('goes to the first row on ArrowDown, and the arrows then move in the rows', async () => {
      const { user } = await open();

      await user.keyboard('{ArrowDown}');
      expect(document.activeElement).toHaveTextContent('Acme Corp');

      await user.keyboard('{ArrowDown}');
      expect(document.activeElement).toHaveTextContent('Globex Inc');
    });

    it('clears the text on Escape and keeps the menu, then closes it on the next Escape', async () => {
      const { user, field } = await open();

      await user.keyboard('hoo{Escape}');

      expect(field).toHaveValue('');
      expect(field).toHaveFocus();
      expect(items()).toHaveLength(SIX.length);
      // A menu that closes keeps its element while it fades out: read its state.
      await new Promise(resolve => setTimeout(resolve, 50));
      expect(field.closest('[role="menu"]')).toHaveAttribute('data-state', 'open');

      await user.keyboard('{Escape}');
      await closed(field);
    });

    it('clears the text with its button, and the menu stays', async () => {
      const { user, field } = await open();
      await user.keyboard('hoo');

      // By its label: the list has no position in jsdom, so its button has no accessible name.
      await user.click(screen.getByLabelText('Clear search'));

      expect(field).toHaveValue('');
      expect(field).toHaveFocus();
      expect(field.closest('[role="menu"]')).toHaveAttribute('data-state', 'open');
      expect(items()).toHaveLength(SIX.length);
    });

    it('says when no workspace matches', async () => {
      const { user } = await open();

      await user.keyboard('zzz');

      expect(screen.getByRole('status', { hidden: true })).toHaveTextContent(
        'No workspace matches this search.',
      );
    });

    it('forgets the text when the menu closes with a choice', async () => {
      const { user, field } = await open();

      await user.keyboard('hoo{Enter}');
      await closed(field);
      await user.click(screen.getByRole('button', { name: /Hooli/ }));

      await findMenuItem('Globex Inc');
      expect(items()).toHaveLength(SIX.length);
    });

    it('forgets the text when a click out of the menu closes it with no choice', async () => {
      const { user, field } = await open();
      await user.keyboard('hoo');
      expect(items()).toHaveLength(1);

      // A menu has no box in jsdom: the press needs a position to be out of it.
      await fireEvent.pointerDown(document.body, { clientX: 600, clientY: 600 });
      await closed(field);
      expect(navigator.navigate).not.toHaveBeenCalled();
      await user.click(screen.getByRole('button', { name: /Acme Corp/ }));

      expect(await filterField()).toHaveValue('');
      expect(items()).toHaveLength(SIX.length);
    });
  });

  describe('the actions of a row, with the keyboard', () => {
    /** Opens the menu on the row of Globex, which has the three actions. */
    const onGlobex = async () => {
      allowed = ['list_access', 'update_workspace', 'delete_workspace'];
      const user = userEvent.setup();
      render(InSidebar, { component: WorkspaceSelector });
      await user.click(screen.getByRole('button', { name: /Acme Corp/ }));
      const row = await findMenuItem('Globex Inc');
      await waitFor(() => expect(within(row).getAllByRole('button', { hidden: true })).toHaveLength(3));
      await focusSettled();
      // A menu with no field does not take the focus in jsdom: the arrows start from the row.
      row.focus();
      return { user, row };
    };
    const names = (row: HTMLElement) =>
      within(row)
        .getAllByRole('button', { hidden: true })
        .map(button => button.textContent.trim());

    it('goes to the actions with ArrowRight, and back to the row with ArrowLeft', async () => {
      const { user, row } = await onGlobex();
      const [members, edit, erase] = within(row).getAllByRole('button', { hidden: true });
      expect(names(row)).toEqual(['Members of Globex Inc', 'Edit Globex Inc', 'Delete Globex Inc']);
      expect(row).toHaveAccessibleDescription(
        'Press the right arrow for the actions of this workspace.',
      );

      await user.keyboard('{ArrowRight}');
      expect(members).toHaveFocus();
      await user.keyboard('{ArrowRight}{ArrowRight}');
      expect(erase).toHaveFocus();
      // The last one: the focus stays.
      await user.keyboard('{ArrowRight}');
      expect(erase).toHaveFocus();
      await user.keyboard('{ArrowLeft}');
      expect(edit).toHaveFocus();
      await user.keyboard('{ArrowLeft}{ArrowLeft}');
      expect(row).toHaveFocus();
    });

    it('goes to the next row with ArrowUp, from an action', async () => {
      const { user } = await onGlobex();
      await user.keyboard('{ArrowRight}{ArrowUp}');
      expect(document.activeElement).toBe(await findMenuItem('Acme Corp'));
    });

    it('runs the action on Enter, not the row, and closes the menu before the dialog opens', async () => {
      const { user, row } = await onGlobex();

      await user.keyboard('{ArrowRight}{ArrowRight}{Enter}');

      expect(await screen.findByRole('dialog', { name: 'Edit workspace' })).toBeInTheDocument();
      await waitFor(() => expect(row).not.toBeInTheDocument());
      expect(navigator.navigate).not.toHaveBeenCalled();
    });

    it('closes the menu when Members goes to its page', async () => {
      const { user, row } = await onGlobex();

      await user.keyboard('{ArrowRight}{Enter}');

      await waitFor(() => expect(navigator.navigate).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(row).not.toBeInTheDocument());
    });

    it('closes only the dialog on Escape, and gives the focus back to the switcher', async () => {
      const stop = keepFocusInPage(document);
      const { user } = await onGlobex();
      await user.keyboard('{ArrowRight}{ArrowRight}{Enter}');
      const dialog = await screen.findByRole('dialog', { name: 'Edit workspace' });
      await focusSettled();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);

      await user.keyboard('{Escape}');

      await waitFor(() => expect(dialog).not.toBeInTheDocument());
      await waitFor(() => expect(screen.getByRole('button', { name: /Acme Corp/ })).toHaveFocus());
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
      stop();
    });

    it('deletes the workspace of the row after the confirmation', async () => {
      const { user } = await onGlobex();
      await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{Enter}');

      await user.click(await screen.findByRole('button', { name: 'Continue' }));

      await waitFor(() => expect(remove).toHaveBeenCalledWith('org-2'));
      expect(contextStore.getState().workspace.id).toBe('org-1');
    });
  });

  it('shows the active workspace', () => {
    render(InSidebar, { component: WorkspaceSelector });

    expect(screen.getByRole('button', { name: /Acme Corp/ })).toBeInTheDocument();
  });

  it('asks the user to select a workspace when none is active', () => {
    contextStore.setState({ workspace: { id: null, name: null, slug: null } });
    render(InSidebar, { component: WorkspaceSelector });

    expect(screen.getByRole('button', { name: /Select Workspace/ })).toBeInTheDocument();
  });

  it('lists the workspaces as menu items, and opens the one the user picks', async () => {
    render(InSidebar, { component: WorkspaceSelector });
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /Acme Corp/ }));
    await user.click(await findMenuItem('Globex Inc'));

    expect(navigator.navigate).toHaveBeenCalledWith('/globex-inc/dashboard', undefined);
    expect(contextStore.getState().workspace.id).toBe('org-2');
  });

  it('offers to create a workspace only to a user who may', async () => {
    render(InSidebar, { component: WorkspaceSelector });
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /Acme Corp/ }));
    await findMenuItem('Globex Inc');

    expect(screen.queryByText('Create a workspace')).not.toBeInTheDocument();
  });

  it('opens the create dialog from the menu', async () => {
    grant(Permission.CREATE_WORKSPACE);
    render(InSidebar, { component: WorkspaceSelector });
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /Acme Corp/ }));
    await user.click(await findMenuItem('Create a workspace'));

    expect(
      await screen.findByRole('dialog', { name: 'Create a new workspace' }),
    ).toBeInTheDocument();
  });

  it('creates a workspace from the menu, makes it active and opens its dashboard', async () => {
    grant(Permission.CREATE_WORKSPACE);
    render(InSidebar, { component: WorkspaceSelector });
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /Acme Corp/ }));
    await user.click(await findMenuItem('Create a workspace'));
    const dialog = await screen.findByRole('dialog', { name: 'Create a new workspace' });
    await user.type(within(dialog).getByLabelText('Workspace name'), 'Initech');
    await user.click(within(dialog).getByRole('button', { name: 'Create Workspace' }));

    await waitFor(() =>
      expect(navigator.navigate).toHaveBeenCalledWith('/initech/dashboard', undefined),
    );
    expect(contextStore.getState().workspace).toEqual({ id: 'org-3', name: 'Initech', slug: 'initech' });
  });
});
