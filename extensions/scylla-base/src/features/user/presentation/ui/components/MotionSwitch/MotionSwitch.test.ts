import { describe, it, expect, afterEach } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { getMotionPreference, setMotionPreference } from '@scylla/ui/stores';
import MotionSwitch from './MotionSwitch.svelte';

afterEach(() => {
  setMotionPreference('system');
  localStorage.clear();
});

describe('MotionSwitch', () => {
  it('is off while the app follows the operating system', () => {
    render(MotionSwitch);

    expect(screen.getByRole('switch', { name: 'Reduce motion' })).not.toBeChecked();
  });

  it('stops the motion of the app at once, and gives it back', async () => {
    const user = userEvent.setup();
    render(MotionSwitch);
    const control = screen.getByRole('switch', { name: 'Reduce motion' });

    await user.click(control);
    expect(getMotionPreference()).toBe('reduce');
    expect(document.documentElement).toHaveAttribute('data-motion', 'reduce');
    expect(control).toBeChecked();

    await user.click(control);
    expect(getMotionPreference()).toBe('system');
    expect(control).not.toBeChecked();
  });
});
