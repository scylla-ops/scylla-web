import { describe, it, expect, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { focusSettled, render } from '@test/render.ts';
import NewDashboardDialog from './NewDashboardDialog.svelte';

Element.prototype.getAnimations ??= () => [];

const props = () => ({
  open: true,
  current: { id: 'dash-1', name: 'Ops overview' },
  onCreate: vi.fn(),
  onClose: vi.fn(),
});

describe('NewDashboardDialog', () => {
  it('is a dialog of the xl size with the hint in the note of the shared footer', async () => {
    render(NewDashboardDialog, props());
    const dialog = await screen.findByRole('dialog', { name: 'New dashboard' });

    expect(dialog).toHaveAttribute('data-size', 'xl');
    const footer = dialog.querySelector('[data-slot="dialog-footer"]') as HTMLElement;
    expect(within(footer).getByText('You land in edit mode right after.')).toBeInTheDocument();
    const cancel = within(footer).getByRole('button', { name: 'Cancel' });
    expect(cancel).toHaveAttribute('data-dialog-dismiss');
    expect(cancel).toHaveAttribute('data-variant', 'outline');
    expect(within(footer).getByRole('button', { name: 'Create dashboard' })).toBeInTheDocument();
  });

  it('asks for a name, then sends one call for a double click', async () => {
    const { onCreate: _onCreate, ...rest } = props();
    const onCreate = vi.fn().mockReturnValue(new Promise(() => {}));
    render(NewDashboardDialog, { ...rest, onCreate });
    const dialog = await screen.findByRole('dialog', { name: 'New dashboard' });
    await focusSettled();
    const create = within(dialog).getByRole('button', { name: 'Create dashboard' });

    await userEvent.click(create);
    const name = within(dialog).getByLabelText('Name');
    await vi.waitFor(() => expect(name).toHaveFocus());
    expect(name).toHaveAccessibleDescription('Fill in this field.');
    expect(onCreate).not.toHaveBeenCalled();

    await userEvent.type(name, 'Release day');
    await userEvent.dblClick(create);
    expect(onCreate).toHaveBeenCalledOnce();
    expect(create).toHaveAttribute('aria-disabled', 'true');
  });

  it('creates the dashboard with its name, its start and the default mark, also with Enter', async () => {
    const { onCreate, ...rest } = props();
    render(NewDashboardDialog, { ...rest, onCreate });
    const dialog = await screen.findByRole('dialog', { name: 'New dashboard' });
    await focusSettled();
    const user = userEvent.setup();

    await user.click(within(dialog).getByRole('radio', { name: /Current dashboard/ }));
    await user.click(within(dialog).getByRole('checkbox'));
    await user.type(within(dialog).getByLabelText('Name'), 'Release day{Enter}');

    expect(onCreate).toHaveBeenCalledWith('Release day', { copyOf: 'dash-1' }, true);
  });

  it('closes with Cancel', async () => {
    const { onClose, ...rest } = props();
    render(NewDashboardDialog, { ...rest, onClose });
    const dialog = await screen.findByRole('dialog', { name: 'New dashboard' });

    await userEvent.setup().click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalled();
  });

  it('stays mounted while closed, and starts empty at each opening', async () => {
    const start = props();
    const { rerender } = render(NewDashboardDialog, start);
    const dialog = await screen.findByRole('dialog', { name: 'New dashboard' });
    await focusSettled();
    const user = userEvent.setup();
    await user.type(within(dialog).getByLabelText('Name'), 'Release day');
    await user.click(within(dialog).getByRole('radio', { name: /Bento/ }));

    await rerender({ ...start, open: false });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await rerender({ ...start, open: true });

    const again = await screen.findByRole('dialog', { name: 'New dashboard' });
    expect(within(again).getByLabelText('Name')).toHaveValue('');
    expect(within(again).getByRole('radio', { name: /Calm/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });
});
