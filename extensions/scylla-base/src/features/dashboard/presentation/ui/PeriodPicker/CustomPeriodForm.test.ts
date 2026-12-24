import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { render } from '@test/render.ts';
import CustomPeriodForm from './CustomPeriodForm.svelte';

const open = () => {
  const onApply = vi.fn();
  render(CustomPeriodForm, { from: '2026-12-01', to: '2026-12-10', today: '2026-12-24', onApply });
  return {
    onApply,
    first: screen.getByLabelText('First day'),
    last: screen.getByLabelText('Last day'),
    apply: screen.getByRole('button', { name: 'Apply' }),
  };
};

describe('CustomPeriodForm', () => {
  it('asks for a missing day on Apply, not before, and focuses it', async () => {
    const { onApply, last, apply } = open();
    await fireEvent.input(last, { target: { value: '' } });
    expect(last).not.toHaveAttribute('aria-invalid');

    await userEvent.click(apply);

    await waitFor(() => expect(last).toHaveFocus());
    expect(last).toHaveAccessibleDescription('Fill in this field.');
    expect(onApply).not.toHaveBeenCalled();
  });

  it('marks the day that is wrong, and applies the period once it is right', async () => {
    const { onApply, first, last, apply } = open();
    await fireEvent.input(first, { target: { value: '2026-12-15' } });

    await userEvent.click(apply);
    await waitFor(() => expect(first).toHaveFocus());
    expect(first).toHaveAttribute('aria-invalid', 'true');
    expect(last).not.toHaveAttribute('aria-invalid');
    expect(onApply).not.toHaveBeenCalled();

    await fireEvent.input(last, { target: { value: '2026-12-20' } });
    await userEvent.click(apply);
    expect(onApply).toHaveBeenCalledWith('2026-12-15', '2026-12-20');
  });
});
