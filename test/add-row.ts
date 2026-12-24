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
    // jsdom has no layout. A list of 100% height above the row takes all of their box, and a box
    // that clips then hides the row: such a list has a box of its own. A tile of a grid has no such
    // neighbor.
    const list = addRow()?.closest('[data-part="add-row"].pt-2')?.previousElementSibling;
    if (list) expect(list).not.toHaveClass('h-full');
  });
