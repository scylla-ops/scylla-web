import { describe, it, expect } from 'vitest';
import { createMeasuredRowHeight } from '../measured-row-height.state.svelte.ts';

/** A table body with rows of these heights, 2 px apart, as `DataTable` draws them. */
const tableWith = (heights: number[]) => {
  const container = document.createElement('div');
  const body = document.createElement('tbody');
  body.style.rowGap = '2px';
  container.append(body);
  addRows(body, heights);
  return { container, body };
};

const addRows = (body: HTMLElement, heights: number[]) => {
  for (const height of heights) {
    const row = document.createElement('tr');
    row.dataset.part = 'data-table-row';
    row.getBoundingClientRect = () => ({ height }) as DOMRect;
    body.append(row);
  }
};

const settle = () => new Promise(resolve => setTimeout(resolve));

describe('createMeasuredRowHeight', () => {
  it('has no height while no row has a layout', () => {
    const rows = createMeasuredRowHeight();
    rows.measure(tableWith([0, 0]).container);

    expect(rows.height).toBeNull();
  });

  it('gives the step from a row to the next: the tallest row and the gap', () => {
    const rows = createMeasuredRowHeight();
    rows.measure(tableWith([52, 60, 52]).container);

    expect(rows.height).toBe(62);
  });

  it('reads the rows that come later', async () => {
    const rows = createMeasuredRowHeight();
    const { container, body } = tableWith([]);
    rows.measure(container);

    addRows(body, [52]);
    await settle();

    expect(rows.height).toBe(54);
  });

  it('only grows, so a page of short rows cannot make the page size flip back', async () => {
    const rows = createMeasuredRowHeight();
    const { container, body } = tableWith([60]);
    rows.measure(container);

    body.replaceChildren();
    addRows(body, [52]);
    await settle();

    expect(rows.height).toBe(62);
  });

  it('does not count the cards of the phone layout', () => {
    const rows = createMeasuredRowHeight();
    const container = document.createElement('div');
    const card = document.createElement('div');
    card.dataset.part = 'data-table-row';
    card.getBoundingClientRect = () => ({ height: 140 }) as DOMRect;
    container.append(card);

    rows.measure(container);

    expect(rows.height).toBeNull();
  });
});
