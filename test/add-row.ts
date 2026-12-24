import { waitFor } from '@testing-library/svelte';
import { expect } from 'vitest';
import { endTransitions } from './render.ts';

/** The add action at the end of a list. Its name is also the name of the button of the header. */
export const addRow = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('[data-part="add-row"] :is(a, button)');

/** Waits for the row with this label, or for its end (`null`): it leaves after its fade. */
export const expectAddRow = (label: string | null) =>
  waitFor(() => {
    endTransitions();
    expect(addRow()?.textContent?.trim() ?? null).toBe(label);
  });
