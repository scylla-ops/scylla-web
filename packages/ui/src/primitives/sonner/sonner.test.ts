import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import { render } from '@test/render.ts';
import { toast } from '../../utils/toast.ts';
import { Toaster } from '../index.ts';

const place = async () => {
  render(Toaster);
  toast.success('Saved');
  const list = (await screen.findByText('Saved')).closest<HTMLElement>('[data-sonner-toaster]')!;
  return `${list.dataset.yPosition}-${list.dataset.xPosition}`;
};

describe('Toaster', () => {
  it('shows a message at the bottom right of a window', async () => {
    expect(await place()).toBe('bottom-right');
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
