import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { expectNoLayoutShift } from '@test/layout.ts';
import { focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { SecretEntity } from '@base/features/secret/domain/entities/secret.entity.ts';
import type { SecretUsage } from '@base/features/secret/domain/structs/secret-usage.struct.ts';
import EditSecretDialog from './EditSecretDialog.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn() } }));

const secret: SecretEntity = {
  id: 'secret-1',
  projectId: 'project-1',
  name: 'DATABASE_URL',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const usage = (names: string[], totalCount = names.length): SecretUsage => ({
  pipelines: names.map(name => ({ id: `id-${name}`, name })),
  totalCount,
});

let teardown: Array<() => void> = [];
let update: ReturnType<typeof vi.fn>;
let listPipelines: ReturnType<typeof vi.fn>;
let onClose: ReturnType<typeof vi.fn<() => void>>;

const setUp = (using = usage(['build', 'deploy'], 5)) => {
  update = vi.fn().mockResolvedValue(secret);
  listPipelines = vi.fn().mockResolvedValue(using);
  onClose = vi.fn<() => void>();
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({
      secret: { secretRepository: { update, listPipelinesUsing: listPipelines } },
    }),
  ];
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });

  return render(EditSecretDialog, { open: true, secret, projectId: 'project-1', onClose });
};

/** The box of the pipelines in the warning: it has one height in each state. */
const usageBox = () => {
  const box = document.querySelector<HTMLElement>('[data-part="secret-usage"]');
  expect(box).toHaveClass('h-24', 'overflow-y-auto');
  // The box scrolls and has no control: the keyboard reaches it by its own tab stop.
  expect(box).toHaveAttribute('tabindex', '0');
  expect(box).toHaveAttribute('role', 'group');
  expect(box).toHaveAccessibleName('Pipelines that use this secret');
  expect(box).not.toHaveClass('outline-none');
  return box!;
};

beforeEach(() => vi.clearAllMocks());

afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

describe('EditSecretDialog', () => {
  it('never shows the value', async () => {
    setUp();
    await focusSettled();

    expect(screen.getByLabelText('New value')).toHaveValue('');
  });

  it('warns before it replaces a value, with the pipelines that use the secret', async () => {
    const user = userEvent.setup();
    setUp();
    await focusSettled();

    await user.type(screen.getByLabelText('New value'), 'postgres://new');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    const warning = await screen.findByRole('alertdialog');
    expect(warning).toHaveTextContent('Replace the value of DATABASE_URL?');
    expect(warning).toHaveTextContent('The current value is lost. You cannot recover it.');
    expect(warning).toHaveTextContent('Running jobs keep the old value.');
    expect(within(warning).getByRole('button', { name: 'Cancel' })).toHaveAttribute(
      'data-dialog-dismiss',
    );
    const list = await screen.findByRole('list', { name: 'Pipelines that use this secret' });
    expect(list).toHaveTextContent('build');
    expect(list).toHaveTextContent('deploy');
    expect(warning).toHaveTextContent('and 3 more');
    expect(listPipelines).toHaveBeenCalledWith('project-1', 'DATABASE_URL');
    expect(update).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Replace value' }));

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({
        secretId: 'secret-1',
        value: 'postgres://new',
      }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('stays open when the server refuses the new value', async () => {
    const user = userEvent.setup();
    setUp();
    update.mockRejectedValue(new ScyllaError('down', { code: 'UNAVAILABLE' }));
    await focusSettled();
    await user.type(screen.getByLabelText('New value'), 'postgres://new');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await user.click(await screen.findByRole('button', { name: 'Replace value' }));

    await waitFor(() => expect(update).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Replace value' })).toBeEnabled());
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('goes back to the typed value when the warning is cancelled, also after a refusal', async () => {
    const user = userEvent.setup();
    setUp();
    update.mockRejectedValue(new ScyllaError('down', { code: 'UNAVAILABLE' }));
    await focusSettled();
    await user.type(screen.getByLabelText('New value'), 'postgres://new');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    const cancelWarning = async () =>
      user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));

    await cancelWarning();
    expect(await screen.findByLabelText('New value')).toHaveValue('postgres://new');

    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.click(await screen.findByRole('button', { name: 'Replace value' }));
    await waitFor(() => expect(update).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Replace value' })).toBeEnabled());
    await cancelWarning();
    expect(await screen.findByLabelText('New value')).toHaveValue('postgres://new');
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each([
    ['Escape', () => userEvent.keyboard('{Escape}')],
    [
      'a click outside',
      async () => {
        // Out of the box of the dialog, which jsdom puts at 0. The dialog reads the click 10 ms later.
        await fireEvent.pointerDown(document.body, { clientX: 600, clientY: 600 });
        await new Promise(resolve => setTimeout(resolve, 30));
      },
    ],
  ])('keeps the value on %s, after the warning is cancelled', async (_case, leave) => {
    const user = userEvent.setup();
    setUp();
    await focusSettled();
    await user.type(screen.getByLabelText('New value'), 'postgres://new');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    const warning = await screen.findByRole('alertdialog');
    await user.click(within(warning).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    await focusSettled();

    await leave();
    await focusSettled();

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText('New value')).toHaveValue('postgres://new');

    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it.each([
    ['the form is cancelled', 'Cancel', secret],
    ['the value is replaced', 'Replace value', secret],
    ['the dialog opens on another secret', 'Cancel', { ...secret, id: 'secret-2', name: 'API_KEY' }],
  ])('starts again from an empty field after %s', async (_case, last, next) => {
    const user = userEvent.setup();
    const { rerender } = setUp();
    onClose.mockImplementation(() => void rerender({ open: false }));
    await focusSettled();
    await user.type(screen.getByLabelText('New value'), 'postgres://new');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    const warning = await screen.findByRole('alertdialog');
    if (last === 'Cancel') {
      await user.click(within(warning).getByRole('button', { name: last }));
      await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: last }));
    } else {
      await user.click(within(warning).getByRole('button', { name: last }));
    }
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByLabelText('New value')).not.toBeInTheDocument());

    await rerender({ open: true, secret: next });

    expect(await screen.findByLabelText('New value')).toHaveValue('');
  });

  it('keeps the name of the secret in the two dialogs while they change place', async () => {
    const user = userEvent.setup();
    setUp();
    await focusSettled();
    const edit = screen.getByRole('dialog');
    const editTitle = within(edit).getByRole('heading').textContent;
    expect(editTitle).toBe('Edit secret DATABASE_URL');

    await user.type(screen.getByLabelText('New value'), 'new');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    const warning = await screen.findByRole('alertdialog');
    expect(within(edit).getByRole('heading', { hidden: true }).textContent).toBe(editTitle);
    await within(warning).findByText('build');
    const text = warning.textContent;

    await user.click(within(warning).getByRole('button', { name: 'Cancel' }));

    expect(text).toContain('Replace the value of DATABASE_URL?');
    expect(warning.textContent).toBe(text);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(screen.getByRole('dialog', { name: editTitle })).toBeInTheDocument();
  });

  it('says so when no pipeline uses the secret', async () => {
    const user = userEvent.setup();
    setUp(usage([]));
    await focusSettled();

    await user.type(screen.getByLabelText('New value'), 'new');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('No pipeline uses this secret')).toBeInTheDocument();
    expect(usageBox()).toHaveTextContent('No pipeline uses this secret');
  });

  it('sends nothing when the warning is cancelled', async () => {
    const user = userEvent.setup();
    setUp();
    await focusSettled();

    await user.type(screen.getByLabelText('New value'), 'new');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(update).not.toHaveBeenCalled();
    expect(await screen.findByLabelText('New value')).toHaveValue('new');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('lists no pipeline without LIST_PIPELINES_BY_PROJECT, and still warns', async () => {
    const user = userEvent.setup();
    setUp();
    permissionsStore.setState({ permissions: { scopes: [] } });
    await focusSettled();

    await user.type(screen.getByLabelText('New value'), 'new');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Replace the value');
    expect(usageBox()).toHaveTextContent('You cannot see which pipelines use this secret.');
    expect(listPipelines).not.toHaveBeenCalled();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('says so when the pipelines that use the secret cannot be loaded, and still warns', async () => {
    const user = userEvent.setup();
    setUp();
    listPipelines.mockRejectedValue(new ScyllaError('boom'));
    await focusSettled();

    await user.type(screen.getByLabelText('New value'), 'new');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText("We couldn't load the pipelines that use this secret."),
    ).toBeInTheDocument();
    expect(usageBox()).toHaveTextContent("We couldn't load the pipelines that use this secret.");
    // A red text has too little contrast on the box: only the icon is red.
    expect(usageBox().querySelector('p.text-destructive')).toBeNull();
    expect(usageBox().querySelector('svg.text-destructive')).not.toBeNull();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Replace value' })).toBeEnabled();
  });

  it('reaches the box of the pipelines with Tab and Shift+Tab, each time', async () => {
    const user = userEvent.setup();
    setUp();
    await focusSettled();
    await user.type(screen.getByLabelText('New value'), 'new');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    const warning = await screen.findByRole('alertdialog');
    await within(warning).findByText('build');
    const box = usageBox();
    within(warning).getByRole('button', { name: 'Cancel' }).focus();

    await user.keyboard('{Shift>}{Tab}{/Shift}');
    expect(box).toHaveFocus();
    await user.keyboard('{Tab}');
    expect(within(warning).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.keyboard('{Shift>}{Tab}{/Shift}');
    expect(box).toHaveFocus();
  });

  it('waits in the box of the pipelines, and keeps this box when they arrive', async () => {
    const user = userEvent.setup();
    setUp();
    let arrive: (value: SecretUsage) => void = () => undefined;
    listPipelines.mockReturnValue(new Promise<SecretUsage>(resolve => (arrive = resolve)));
    await focusSettled();
    await user.type(screen.getByLabelText('New value'), 'new');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    const status = await screen.findByRole('status', { name: 'Loading…' });
    const box = usageBox();
    expect(box).toContainElement(status);

    await expectNoLayoutShift(
      async () => {
        arrive(usage(['build', 'deploy'], 5));
        await screen.findByText('build');
      },
      box,
      { checkContent: false },
    );
    expect(usageBox()).toBe(box);
    expect(box).toHaveTextContent('and 3 more');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
