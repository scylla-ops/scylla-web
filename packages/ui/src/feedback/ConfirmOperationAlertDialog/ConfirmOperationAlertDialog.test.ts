import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { render } from '@test/render.ts';
import ConfirmOperationAlertDialog from './ConfirmOperationAlertDialog.svelte';

const props = {
  open: true,
  onOpenChange: vi.fn(),
  onContinue: vi.fn(),
  title: 'Delete the secret “TOKEN”?',
  continueLabel: 'Continue',
};

describe('ConfirmOperationAlertDialog', () => {
  it('confirms with a destructive button: it confirms an action that takes something away', async () => {
    render(ConfirmOperationAlertDialog, { ...props, continueLabel: 'Delete' });

    const confirm = await screen.findByRole('button', { name: 'Delete' });
    expect(confirm).toHaveAttribute('data-variant', 'destructive');
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveAttribute(
      'data-variant',
      'outline',
    );
  });

  it('confirms with the default button when the action takes nothing away', async () => {
    render(ConfirmOperationAlertDialog, {
      ...props,
      continueLabel: 'Reactivate',
      variant: 'default',
    });

    expect(await screen.findByRole('button', { name: 'Reactivate' })).toHaveAttribute(
      'data-variant',
      'default',
    );
  });

  it('marks its Cancel as a control that closes the dialog', async () => {
    render(ConfirmOperationAlertDialog, props);

    expect(await screen.findByRole('button', { name: 'Cancel' })).toHaveAttribute(
      'data-dialog-dismiss',
    );
    expect(screen.getByRole('button', { name: 'Continue' })).not.toHaveAttribute(
      'data-dialog-dismiss',
    );
  });

  it('disables only the main action with continueDisabled: Cancel stays on', async () => {
    render(ConfirmOperationAlertDialog, { ...props, continueDisabled: true });

    expect(await screen.findByRole('button', { name: 'Continue' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
  });

  it('disables each button while the operation runs, the second action too', async () => {
    render(ConfirmOperationAlertDialog, {
      ...props,
      isLoading: true,
      alternative: { label: 'Keep', onSelect: vi.fn() },
    });

    expect(await screen.findByRole('button', { name: 'Continue' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Keep' })).toBeDisabled();
  });

  it('puts a second action, outline, between Cancel and the main action, and calls it', async () => {
    const onSelect = vi.fn();
    const onContinue = vi.fn();
    render(ConfirmOperationAlertDialog, {
      ...props,
      onContinue,
      continueLabel: 'Delete',
      alternative: { label: 'Keep', onSelect },
    });

    const keep = await screen.findByRole('button', { name: 'Keep' });
    expect(keep).toHaveAttribute('data-variant', 'outline');
    const footer = screen.getByRole('alertdialog').querySelector('[data-slot=alert-dialog-footer]');
    const names = [...(footer?.querySelectorAll('button') ?? [])].map(button =>
      button.textContent?.trim(),
    );
    expect(names).toEqual(['Cancel', 'Keep', 'Delete']);

    await userEvent.click(keep);

    expect(onSelect).toHaveBeenCalledOnce();
    expect(onContinue).not.toHaveBeenCalled();
  });
});
