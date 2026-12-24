import { afterEach, describe, it, expect, vi } from 'vitest';
import { flushSync } from 'svelte';
import { render, screen } from '@testing-library/svelte';
import { sizeListSkeletons, skeletonCardHeights } from '@test/layout.ts';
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

  it('draws 20 rows at most in the table form: a page of 100 rows does not fill the page', () => {
    const { container } = render(ListSkeleton, { variant: 'table', rows: 100 });
    expect(container.querySelectorAll('[data-part="list-skeleton-row"]')).toHaveLength(20);

    sizeListSkeletons(375);
    render(ListSkeleton, { variant: 'table', rows: 100 });
    expect(skeletonCardHeights()).toHaveLength(20);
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
    const cards = container.querySelectorAll<HTMLElement>('[data-part="list-skeleton-card"]');
    expect(cards).toHaveLength(2);
    // The usual card, the gap and the corners of `DataTable`.
    expect(cards[0]).toHaveClass('h-[136px]', 'w-full', 'rounded-2xl');
    expect(cards[0]?.parentElement).toHaveClass('flex-col', 'gap-2.5');
    // `createPagination` measures these: a skeleton card is not a row.
    expect(container.querySelector('[data-part="data-table-row"]')).toBeNull();
  });

  it('gives the cards the height, the gap and the corners of the real card of the list', () => {
    sizeListSkeletons(375);
    const { container } = render(ListSkeleton, {
      variant: 'table',
      rows: 3,
      class: 'gap-3',
      rowClass: 'h-[114px] rounded-xl',
    });

    expect(skeletonCardHeights()).toEqual(['114px', '114px', '114px']);
    const card = container.querySelector('[data-part="list-skeleton-card"]');
    expect(card).toHaveClass('w-full', 'rounded-xl');
    expect(card).not.toHaveClass('rounded-2xl');
    expect(card).not.toHaveClass('h-14');
    expect(card?.parentElement).toHaveClass('gap-3');
    expect(card?.parentElement).not.toHaveClass('gap-2.5');
  });

  it('gives the cards the height that the real card has at the width of the box', () => {
    const heightAt = (width: number) => {
      sizeListSkeletons(width);
      const { unmount } = render(ListSkeleton, {
        variant: 'table',
        rows: 1,
        rowClass: 'h-[142.5px] @min-[500px]:h-[120.5px]',
      });
      const heights = skeletonCardHeights();
      unmount();
      return heights;
    };

    expect(heightAt(499)).toEqual(['142.5px']);
    expect(heightAt(500)).toEqual(['120.5px']);
  });

  it('becomes cards at the width where the real table does (cardsBelow), 640 px by default', () => {
    sizeListSkeletons(700);
    const { unmount } = render(ListSkeleton, { variant: 'table', rows: 2 });
    expect(skeletonCardHeights()).toEqual([]);
    unmount();

    render(ListSkeleton, { variant: 'table', rows: 2, cardsBelow: 790 });
    expect(skeletonCardHeights()).toHaveLength(2);
  });

  it('gives a list row its default shape, and the table form no class of the cards', () => {
    const { container } = render(ListSkeleton, { rows: 1 });
    expect(container.querySelector('[data-slot="skeleton"]')).toHaveClass('h-14', 'w-full');

    const table = render(ListSkeleton, {
      variant: 'table',
      rows: 1,
      class: 'gap-3',
      rowClass: 'rounded-xl',
    }).container;
    const row = table.querySelector('[data-part="list-skeleton-row"]');
    expect(row).toHaveClass('rounded-[10px]');
    expect(row?.parentElement).toHaveClass('gap-0.5');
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
