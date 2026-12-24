import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { expectNoLayoutShift } from '@test/layout.ts';
import { render } from '@test/render.ts';
// The fixture pins the id generic.
import FormDialog from './FormDialog.fixture.svelte';
import { FormItemType, type FormItem } from '../scylla-form.struct.ts';

const items: readonly FormItem<'name'>[] = [
  { id: 'name', type: FormItemType.Input, inputType: 'text', label: 'Name' },
];

const base = { items, onOpenChange: vi.fn(), onSubmit: vi.fn(), title: 'New secret' };

describe('FormDialog', () => {
  it('renders nothing while closed', () => {
    render(FormDialog, { ...base, open: false });

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('is titled and described by its own header', async () => {
    render(FormDialog, { ...base, open: true, description: 'Available to every pipeline.' });

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAccessibleName('New secret');
    expect(dialog).toHaveAccessibleDescription('Available to every pipeline.');
  });

  it('says what is missing on Create, then submits the values', async () => {
    const onSubmit = vi.fn();
    render(FormDialog, { ...base, open: true, onSubmit });

    await screen.findByRole('dialog');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Fill in this field.');
    expect(onSubmit).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('Name'), 'api-token');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));

    expect(onSubmit).toHaveBeenCalledWith({ name: 'api-token' });
  });

  it('closes through its Cancel button without submitting', async () => {
    const onOpenChange = vi.fn();
    const onSubmit = vi.fn();
    render(FormDialog, { ...base, open: true, onOpenChange, onSubmit });

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('keeps Cancel still while the mutation runs: the submit keeps the width of its longer label', async () => {
    const { rerender } = render(FormDialog, { ...base, open: true });
    const within = await screen.findByRole('dialog');
    const cancel = screen.getByRole('button', { name: 'Cancel' });

    await expectNoLayoutShift(() => rerender({ isPending: true }), cancel, { within, align: 'end' });
  });

  it('shows the pending label and stops both buttons while the mutation runs', async () => {
    render(FormDialog, { ...base, open: true, isPending: true });

    expect(await screen.findByRole('button', { name: 'Creating...' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  });

  it('stays open while the mutation runs: Escape does nothing and the close button is off', async () => {
    const onOpenChange = vi.fn();
    render(FormDialog, { ...base, open: true, onOpenChange, isPending: true });
    const close = await screen.findByRole('button', { name: 'Close' });

    await userEvent.keyboard('{Escape}');

    expect(close).toBeDisabled();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('uses caller-supplied submit and pending labels', async () => {
    const { rerender } = render(FormDialog, {
      ...base,
      open: true,
      submitLabel: 'Save',
      pendingLabel: 'Saving...',
    });
    expect(await screen.findByRole('button', { name: 'Save' })).toBeInTheDocument();

    await rerender({
      ...base,
      open: true,
      submitLabel: 'Save',
      pendingLabel: 'Saving...',
      isPending: true,
    });

    expect(screen.getByRole('button', { name: 'Saving...' })).toBeInTheDocument();
  });

  it('leaves only one way out when hideCancel is set', async () => {
    render(FormDialog, { ...base, open: true, hideCancel: true });

    await screen.findByRole('dialog');

    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument();
  });
});
