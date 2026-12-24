import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { render } from '@test/render.ts';
import Pagination from './Pagination.svelte';
import PaginationSlot from './PaginationSlot.svelte';
import type { OpenPaginationInfo, PaginationInfo } from '../../structs/pagination.struct.ts';

const OPEN: OpenPaginationInfo = {
  page: 2,
  pageSize: 20,
  itemCount: 20,
  hasNext: true,
  hasPrevious: true,
};

const TOTAL: PaginationInfo = {
  totalCount: 54,
  page: 1,
  pageSize: 20,
  totalPages: 3,
  hasNext: true,
  hasPrevious: false,
};

const slot = () => document.querySelector('[data-slot="pagination-slot"]');
const part = (name: string) => document.querySelector<HTMLElement>(`[data-part="${name}"]`);

describe('Pagination', () => {
  it('drops the total of the range in a bar under 20 rem, also in the invisible text', () => {
    render(Pagination, { paginationInfo: TOTAL, onPageChange: vi.fn() });

    for (const [name, full, narrow] of [
      ['pagination-range-text', '1–20 of 54', '1–20'],
      ['pagination-range-reserve', '41–54 of 54', '41–54'],
    ] as const) {
      const [wide, short] = [...part(name)!.children];
      expect(wide).toHaveTextContent(full);
      expect(wide).toHaveClass('@max-xs:hidden');
      expect(short!.textContent).toBe(narrow);
      expect(short).toHaveClass('hidden', '@max-xs:inline');
    }
  });

  describe('with no total', () => {
    it('shows the range of the page and the page number only', () => {
      render(Pagination, { paginationInfo: OPEN, onPageChange: vi.fn() });

      expect(screen.getByText('21–40')).toBeInTheDocument();
      expect(screen.getByText('Page 2')).toHaveClass('sr-only');
      expect(screen.getByText('2').closest('[data-part="pagination-page"]')).toHaveAttribute(
        'aria-hidden',
        'true',
      );
      expect(screen.queryByText(/ of /)).not.toBeInTheDocument();
      expect(screen.queryByText(/\//)).not.toBeInTheDocument();
    });

    it('ends the range on the last row of a short page', () => {
      render(Pagination, {
        paginationInfo: { ...OPEN, page: 3, itemCount: 5, hasNext: false },
        onPageChange: vi.fn(),
      });

      expect(screen.getByText('41–45')).toBeInTheDocument();
    });

    it('shows no range for a page with no row', () => {
      render(Pagination, {
        paginationInfo: { ...OPEN, page: 1, itemCount: 0, hasNext: false, hasPrevious: false },
        onPageChange: vi.fn(),
      });

      expect(part('pagination-range-text')).toHaveTextContent(/^$/);
    });

    it('keeps the room of 3 digits in the range and of 2 in the page: "previous" moves nothing', () => {
      render(Pagination, { paginationInfo: OPEN, onPageChange: vi.fn() });

      // The widest texts are in the same grid cell as the real ones, invisible.
      expect(part('pagination-range-reserve')).toHaveTextContent('999–999');
      expect(part('pagination-range-reserve')).toHaveClass('invisible', 'col-start-1', 'row-start-1');
      expect(part('pagination-page-reserve')).toHaveTextContent('99');
    });

    it('goes to the next and the previous page', async () => {
      const onPageChange = vi.fn();
      render(Pagination, { paginationInfo: OPEN, onPageChange });

      await userEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
      await userEvent.click(screen.getByRole('button', { name: 'Go to previous page' }));

      expect(onPageChange.mock.calls).toEqual([[3], [1]]);
    });
  });

  it('says that "next" is off on the last page, and keeps its focus', async () => {
    const onPageChange = vi.fn();
    const { rerender } = render(Pagination, { paginationInfo: TOTAL, onPageChange });
    const next = screen.getByRole('button', { name: 'Go to next page' });
    expect(next).not.toHaveAttribute('aria-disabled');
    expect(screen.getByRole('button', { name: 'Go to previous page' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    next.focus();

    await rerender({
      paginationInfo: { ...TOTAL, page: 3, hasNext: false, hasPrevious: true },
      onPageChange,
    });

    expect(next).toHaveAttribute('aria-disabled', 'true');
    expect(next).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onPageChange).not.toHaveBeenCalled();
  });

  it('keeps the form with a total: the range of the total and the page of the pages', () => {
    render(Pagination, { paginationInfo: TOTAL, onPageChange: vi.fn() });

    expect(screen.getByText('1–20 of 54')).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 3')).toHaveClass('sr-only');
    expect(screen.getByText('1 / 3').closest('[data-part="pagination-page"]')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('keeps the width of the last range and of the last page, thus the picker does not move', async () => {
    const { rerender } = render(Pagination, {
      paginationInfo: TOTAL,
      onPageChange: vi.fn(),
      pageSizeChoice: 20,
      onPageSizeChange: vi.fn(),
    });
    const range = part('pagination-range');
    // Tabular figures: each digit has one width. The range never wraps, also on a phone.
    expect(range).toHaveClass('grid', 'whitespace-nowrap', 'tabular-nums');
    expect(part('pagination-range-reserve')).toHaveTextContent('41–54 of 54');
    expect(part('pagination-range-reserve')).toHaveAttribute('aria-hidden', 'true');
    expect(part('pagination-page-reserve')).toHaveTextContent('3 / 3');

    await rerender({ paginationInfo: { ...TOTAL, page: 2, hasPrevious: true } });

    expect(part('pagination-range')).toBe(range);
    expect(part('pagination-range-text')).toHaveTextContent('21–40 of 54');
    expect(part('pagination-range-reserve')).toHaveTextContent('41–54 of 54');
    expect(part('pagination-page-reserve')).toHaveTextContent('3 / 3');

    // On the last page, the texts are the widest ones: no copy, each text shows once.
    await rerender({ paginationInfo: { ...TOTAL, page: 3, hasNext: false, hasPrevious: true } });

    expect(part('pagination-range-text')).toContainElement(screen.getByText('41–54 of 54'));
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
    expect(part('pagination-range-reserve')).toBeNull();
    expect(part('pagination-page-reserve')).toBeNull();
  });

  it.each([
    { form: 'with a total', paginationInfo: TOTAL },
    { form: 'with no total', paginationInfo: OPEN },
  ])('shows the label of the picker in a wide bar only, on one line, $form', ({ paginationInfo }) => {
    render(Pagination, {
      paginationInfo,
      onPageChange: vi.fn(),
      pageSizeChoice: 20,
      onPageSizeChange: vi.fn(),
    });

    // The width of the bar decides, not the one of the window: the bar is the container.
    expect(part('pagination-bar')).toHaveClass('@container');
    const label = part('pagination-size-label');
    expect(label).toHaveTextContent('Rows per page');
    expect(label).toHaveClass('hidden', '@lg:inline', 'whitespace-nowrap');
    // With no visible label, the picker keeps its name.
    expect(screen.getByRole('combobox', { name: 'Rows per page' })).toBeInTheDocument();
  });
});

describe('PaginationSlot', () => {
  it('hides the bar of a list with no total when there is no previous and no next page', () => {
    render(PaginationSlot, {
      paginationInfo: { ...OPEN, page: 1, itemCount: 7, hasNext: false, hasPrevious: false },
      onPageChange: vi.fn(),
    });

    // Hidden, not removed: the slot keeps its height.
    expect(slot()).toHaveClass('invisible');
    expect(screen.getByText('1–7')).toBeInTheDocument();
  });

  it('shows the bar of a list with no total when a next or a previous page exists', async () => {
    const { rerender } = render(PaginationSlot, {
      paginationInfo: { ...OPEN, page: 1, hasPrevious: false },
      onPageChange: vi.fn(),
    });
    expect(slot()).not.toHaveClass('invisible');

    await rerender({ paginationInfo: { ...OPEN, hasNext: false } });
    expect(slot()).not.toHaveClass('invisible');
  });

  it('keeps the bar of a list with no total for the size picker when the page holds more rows than the smallest size', () => {
    render(PaginationSlot, {
      paginationInfo: { ...OPEN, page: 1, itemCount: 42, hasNext: false, hasPrevious: false },
      onPageChange: vi.fn(),
      pageSizeChoice: 100,
      onPageSizeChange: vi.fn(),
    });

    expect(slot()).not.toHaveClass('invisible');
    expect(screen.getByRole('combobox', { name: 'Rows per page' })).toBeInTheDocument();
  });

  it('keeps the rule of a list with a total: hidden with one page', async () => {
    const { rerender } = render(PaginationSlot, {
      paginationInfo: { ...TOTAL, totalCount: 8, totalPages: 1, hasNext: false },
      onPageChange: vi.fn(),
    });
    expect(slot()).toHaveClass('invisible');

    await rerender({ paginationInfo: TOTAL });
    expect(slot()).not.toHaveClass('invisible');
  });
});
