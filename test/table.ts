import { screen, within } from '@testing-library/svelte';
import { expect } from 'vitest';

/** The rule of the lists: each header and each cell starts at the left, the row actions apart. */
export const expectLeftColumns = () => {
  const [head, row] = screen.getAllByRole('row');
  const heads = within(head).getAllByRole('columnheader');
  const cells = within(row).getAllByRole('cell');
  const shown = heads.filter(one => !one.querySelector('.sr-only'));
  expect(shown.length).toBeGreaterThan(1);
  for (const one of shown) {
    expect(one).toHaveClass('text-left', 'justify-start');
    const cell = cells[heads.indexOf(one)];
    expect(cell).toHaveClass('text-left');
    // The box that the table puts around the content of a cell.
    expect(cell.firstElementChild).not.toHaveClass('justify-center');
  }
};
