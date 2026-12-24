import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { holdsLeave } from '@scylla/core-sdk';
import { render } from '@test/render.ts';
import UnsavedChanges from '../UnsavedChanges.svelte';

const go = vi.fn();
let rerender: (props: { dirty: boolean }) => Promise<void>;
beforeEach(() => {
  go.mockClear();
  ({ rerender } = render(UnsavedChanges, { dirty: true }));
});
afterEach(() => vi.restoreAllMocks());

it('asks before a navigation, then stays or goes on with it', async () => {
  expect(holdsLeave(go)).toBe(true);
  await userEvent.click(await screen.findByRole('button', { name: 'Stay' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(go).not.toHaveBeenCalled();

  expect(holdsLeave(go)).toBe(true);
  await userEvent.click(await screen.findByRole('button', { name: 'Leave without saving' }));
  expect(go).toHaveBeenCalledOnce();
});

it('lets the navigation go when the form holds nothing, or after its save', async () => {
  await rerender({ dirty: false });
  expect(holdsLeave(go)).toBe(false);
});
