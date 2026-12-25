import { describe, it, expect, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { focusSettled, render } from '@test/render.ts';
import RenameDialog from './RenameDialog.svelte';

Element.prototype.getAnimations ??= () => [];

describe('RenameDialog', () => {
  it('is a form dialog: a labelled required field with the name, and a marked Cancel', async () => {
    const onRename = vi.fn();
    render(RenameDialog, { open: true, name: 'Ops overview', onRename, onClose: vi.fn() });
    const dialog = await screen.findByRole('dialog', { name: 'Rename' });
    await focusSettled();

    expect(within(dialog).getByLabelText('Name')).toHaveValue('Ops overview');
    expect(within(dialog).getByLabelText('Name')).toHaveAttribute('aria-required', 'true');
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveAttribute(
      'data-dialog-dismiss',
    );

    const user = userEvent.setup();
    await user.clear(within(dialog).getByLabelText('Name'));
    await user.type(within(dialog).getByLabelText('Name'), 'Release day');
    await user.click(within(dialog).getByRole('button', { name: 'Rename' }));

    expect(onRename).toHaveBeenCalledWith('Release day');
  });

  it('refuses a name of spaces only', async () => {
    const onRename = vi.fn();
    render(RenameDialog, { open: true, name: 'Ops overview', onRename, onClose: vi.fn() });
    const dialog = await screen.findByRole('dialog', { name: 'Rename' });
    await focusSettled();
    const user = userEvent.setup();

    await user.clear(within(dialog).getByLabelText('Name'));
    await user.type(within(dialog).getByLabelText('Name'), '   ');

    await user.click(within(dialog).getByRole('button', { name: 'Rename' }));
    expect(within(dialog).getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');
    expect(onRename).not.toHaveBeenCalled();
  });

  it('stays mounted while closed, and starts again from the name at each opening', async () => {
    const props = { open: true, name: 'Ops overview', onRename: vi.fn(), onClose: vi.fn() };
    const { rerender } = render(RenameDialog, props);
    await screen.findByRole('dialog', { name: 'Rename' });
    await focusSettled();
    await userEvent.setup().type(screen.getByLabelText('Name'), ' draft');

    await rerender({ ...props, open: false, name: '' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await rerender({ ...props, open: true, name: 'Night builds' });

    expect(await screen.findByLabelText('Name')).toHaveValue('Night builds');
  });
});
