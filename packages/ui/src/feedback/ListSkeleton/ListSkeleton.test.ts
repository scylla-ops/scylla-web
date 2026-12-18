import { afterEach, describe, it, expect, vi } from 'vitest';
import { flushSync } from 'svelte';
import { render, screen } from '@testing-library/svelte';
import ListSkeleton from './ListSkeleton.svelte';

type Notify = (entries: Array<{ contentRect: { width: number } }>) => void;
let notify: Notify | null = null;

/** The skeleton measures its own box: the test decides how wide it is. */
const observeWidths = () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: Notify) {
        notify = callback;
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    },
  );
};

// `test/setup.ts` owns the stub of `ResizeObserver`: give it back after each test.
afterEach(() => {
  vi.unstubAllGlobals();
  notify = null;
});

describe('ListSkeleton', () => {
  it('shows the rows of a list that loads, hidden from a screen reader', () => {
    const { container } = render(ListSkeleton, { rows: 4, label: 'Loading the apps' });

    expect(screen.getByRole('status', { name: 'Loading the apps' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
    const rows = container.querySelectorAll('[data-slot="skeleton"]');
    expect(rows).toHaveLength(4);
    expect(rows[0]).toHaveAttribute('aria-hidden', 'true');
  });

  it('adds a title bar in the place of the header of the page', () => {
    const { container } = render(ListSkeleton, { rows: 2, header: true });

    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(4);
  });

  it('is named "Loading…" when the caller gives no label', () => {
    render(ListSkeleton);

    expect(screen.getByRole('status', { name: 'Loading…' })).toBeInTheDocument();
  });

  it('draws the table form as the real table: a frame, a header pill and rows of the given height', () => {
    const { container } = render(ListSkeleton, { variant: 'table', rows: 3, rowHeight: 60 });

    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(container.querySelector('[data-part="list-skeleton-frame"]')).toHaveClass(
      'rounded-2xl',
      'border',
      'p-1.5',
    );
    expect(container.querySelector('[data-part="list-skeleton-header"]')).toHaveClass(
      'h-8',
      'rounded-[10px]',
    );
    const rows = container.querySelectorAll<HTMLElement>('[data-part="list-skeleton-row"]');
    expect(rows).toHaveLength(3);
    for (const row of rows) expect(row.style.height).toBe('60px');
  });

  it('makes the frame of the table form wait as its bars do: a fast load shows no empty frame', () => {
    const { container } = render(ListSkeleton, { variant: 'table', rows: 2 });

    expect(container.querySelector('[data-part="list-skeleton-frame"]')).toHaveClass(
      'skeleton-frame',
    );
  });

  it('gives the table rows the height of a row of DataTable by default', () => {
    const { container } = render(ListSkeleton, { variant: 'table', rows: 1 });

    const row = container.querySelector<HTMLElement>('[data-part="list-skeleton-row"]');
    expect(row?.style.height).toBe('56px');
  });

  it('follows the card layout of DataTable in a narrow box: cards, no frame', () => {
    observeWidths();
    const { container } = render(ListSkeleton, { variant: 'table', rows: 2 });

    notify?.([{ contentRect: { width: 375 } }]);
    flushSync();

    expect(container.querySelector('[data-part="list-skeleton-frame"]')).toBeNull();
    const cards = container.querySelectorAll('[data-slot="skeleton"]');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveClass('h-24', 'rounded-xl');
  });

  it('keeps the frame and the rows in a narrow box for a table that scrolls (narrow="table")', () => {
    observeWidths();
    const { container } = render(ListSkeleton, {
      variant: 'table',
      rows: 2,
      rowHeight: 58,
      narrow: 'table',
    });

    notify?.([{ contentRect: { width: 375 } }]);
    flushSync();

    expect(container.querySelector('[data-part="list-skeleton-frame"]')).toBeInTheDocument();
    const rows = container.querySelectorAll<HTMLElement>('[data-part="list-skeleton-row"]');
    expect(rows).toHaveLength(2);
    expect(rows[0]?.style.height).toBe('58px');
  });
});
