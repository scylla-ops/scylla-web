import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { contextStore } from '@platform/context';
import { guardLeave } from '@scylla/core-sdk';
import type { WorkspaceRepository } from '@base/features/workspace/domain/repository/workspace.repository.ts';
import AddWorkspaceDialog from './AddWorkspaceDialog.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn() } }));

let teardown: Array<() => void> = [];
let testNavigator: ReturnType<typeof installTestNavigator>;
let create: ReturnType<typeof vi.fn>;

const setUp = (props: { setOpen?: (open: boolean) => void; hideCancel?: boolean } = {}) => {
  create = vi.fn().mockResolvedValue({ id: 'org-1', name: 'Acme Corp', slug: 'acme-corp' });
  const repository = { create } as unknown as WorkspaceRepository;

  const cache = withQueryClient();
  const restoreRegistry = withRegistry({ workspace: { workspaceRepository: repository } });
  testNavigator = installTestNavigator();
  teardown = [cache.restore, restoreRegistry, testNavigator.restore];

  return render(AddWorkspaceDialog, {
    open: true,
    setOpen: props.setOpen ?? vi.fn(),
    hideCancel: props.hideCancel,
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  contextStore.setState({ workspace: { id: null, name: null, slug: null } });
});

afterEach(() => teardown.forEach(restore => restore()));

describe('AddWorkspaceDialog', () => {
  it('asks for a name on an empty submit, and not for the address', async () => {
    const user = userEvent.setup();
    setUp();
    await focusSettled();

    const button = screen.getByRole('button', { name: 'Create Workspace' });
    await user.click(button);

    const name = screen.getByLabelText('Workspace name');
    expect(name).toHaveAccessibleDescription('Fill in this field.');
    await waitFor(() => expect(name).toHaveFocus());
    expect(screen.getByLabelText('Address (optional)')).not.toHaveAttribute('aria-invalid');
    expect(create).not.toHaveBeenCalled();
  });

  it('creates a workspace without an address', async () => {
    const user = userEvent.setup();
    setUp();
    await focusSettled();

    await user.type(screen.getByLabelText('Workspace name'), 'Acme Corp');
    await user.click(screen.getByRole('button', { name: 'Create Workspace' }));

    await waitFor(() => expect(create).toHaveBeenCalledWith('Acme Corp', undefined));
  });

  it('submits the trimmed name, then closes and navigates to its slug on success', async () => {
    const setOpen = vi.fn();
    const user = userEvent.setup();
    setUp({ setOpen });
    await focusSettled();

    await user.type(screen.getByLabelText('Workspace name'), '  Acme Corp  ');
    await user.type(screen.getByLabelText('Address (optional)'), 'a real one');
    await user.click(screen.getByRole('button', { name: 'Create Workspace' }));

    await waitFor(() => expect(create).toHaveBeenCalledWith('Acme Corp', 'a real one'));
    await waitFor(() => expect(setOpen).toHaveBeenCalledWith(false));
    expect(contextStore.getState().workspace).toEqual({ id: 'org-1', name: 'Acme Corp', slug: 'acme-corp' });
    expect(testNavigator.navigate).toHaveBeenCalledWith('/acme-corp/dashboard', undefined);
  });

  it('keeps the active workspace when the open page holds a draft', async () => {
    const stop = guardLeave(() => true);
    const setOpen = vi.fn();
    const user = userEvent.setup();
    setUp({ setOpen });
    await focusSettled();

    await user.type(screen.getByLabelText('Workspace name'), 'Acme Corp');
    await user.click(screen.getByRole('button', { name: 'Create Workspace' }));

    await waitFor(() => expect(setOpen).toHaveBeenCalledWith(false));
    expect(contextStore.getState().workspace.id).toBeNull();
    stop();
  });

  it('sends a trimmed, non-empty address', async () => {
    const user = userEvent.setup();
    setUp();
    await focusSettled();

    await user.type(screen.getByLabelText('Workspace name'), 'Acme');
    await user.type(screen.getByLabelText('Address (optional)'), '  a real one  ');
    await user.click(screen.getByRole('button', { name: 'Create Workspace' }));

    await waitFor(() => expect(create).toHaveBeenCalledWith('Acme', 'a real one'));
  });

  it('sends one call for two submits, also while it reads the icon', async () => {
    setUp();
    await focusSettled();
    const name = screen.getByLabelText('Workspace name');
    await userEvent.type(name, 'Acme');

    // In one task: the read of the icon has not ended at the second one.
    const form = name.closest('form')!;
    form.requestSubmit();
    form.requestSubmit();

    await waitFor(() => expect(create).toHaveBeenCalled());
    await focusSettled();
    expect(create).toHaveBeenCalledOnce();
  });

  it('hides the Cancel button when hideCancel is set', async () => {
    setUp({ hideCancel: true });
    await focusSettled();

    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });

  it('creates the workspace with the chosen icon, in a write just after', async () => {
    const user = userEvent.setup();
    setUp();
    const update = vi.fn().mockResolvedValue({
      id: 'org-1',
      name: 'Acme Corp',
      slug: 'acme-corp',
      icon: { kind: 'glyph', name: 'building', color: 'chart-2' },
    });
    teardown.push(withRegistry({ workspace: { workspaceRepository: { create, update } } }));
    await focusSettled();

    await user.click(screen.getByRole('button', { name: 'Change the icon' }));
    await user.click(screen.getByRole('button', { name: 'Color 2' }));
    // The editor is a second screen of the dialog: Back gives the form again.
    const editor = screen.getByRole('region', { name: 'Icon' });
    await user.click(within(editor).getByRole('button', { name: 'Back' }));
    await user.type(screen.getByLabelText('Workspace name'), 'Acme Corp');
    await user.click(screen.getByRole('button', { name: 'Create Workspace' }));

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith('org-1', undefined, undefined, {
        kind: 'glyph',
        name: 'building',
        color: 'chart-2',
      }),
    );
    expect(create).toHaveBeenCalledWith('Acme Corp', undefined);
  });

  it('closes on Cancel with no call to the server', async () => {
    const setOpen = vi.fn();
    const user = userEvent.setup();
    setUp({ setOpen });
    await focusSettled();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(setOpen).toHaveBeenCalledWith(false);
    expect(create).not.toHaveBeenCalled();
  });
});
