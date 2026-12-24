import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import { render } from '@test/render.ts';
import { toast } from '../../utils/toast.ts';
import { toastPlaceStore } from '../../stores/toast-place.store.ts';
import { Toaster } from '../index.ts';

/** Each test has its own message: the toasts of the test before stay. */
let count = 0;
const place = async () => {
  render(Toaster);
  const text = `Saved ${(count += 1)}`;
  toast.success(text);
  const list = (await screen.findByText(text)).closest<HTMLElement>('[data-sonner-toaster]')!;
  return `${list.dataset.yPosition}-${list.dataset.xPosition}`;
};

describe('Toaster', () => {
  it('shows a message at the bottom right of a window', async () => {
    expect(await place()).toBe('bottom-right');
  });

  it('shows a message at the top while something holds the corner, and goes back to it after', async () => {
    toastPlaceStore.setState({ away: true });
    expect(await place()).toBe('top-center');

    toastPlaceStore.setState({ away: false });
    await vi.waitFor(() =>
      expect(document.querySelector('[data-sonner-toaster]')).toHaveAttribute('data-y-position', 'bottom'),
    );
  });

  it('shows a message at the top of a phone: the buttons are at the bottom', async () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('639px'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    expect(await place()).toBe('top-center');
  });
});
