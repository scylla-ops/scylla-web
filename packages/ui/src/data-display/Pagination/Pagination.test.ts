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

describe('Pagination', () => {
  describe('with no total', () => {
    it('shows the range of the page and the page number only', () => {
      render(Pagination, { paginationInfo: OPEN, onPageChange: vi.fn() });

      expect(screen.getByText('21–40')).toBeInTheDocument();
      expect(screen.getByText('Page 2')).toHaveClass('sr-only');
      expect(screen.getByText('2')).toHaveAttribute('aria-hidden', 'true');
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

      expect(screen.queryByText(/–/)).not.toBeInTheDocument();
    });

    it('goes to the next and the previous page', async () => {
      const onPageChange = vi.fn();
      render(Pagination, { paginationInfo: OPEN, onPageChange });

      await userEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
      await userEvent.click(screen.getByRole('button', { name: 'Go to previous page' }));

      expect(onPageChange.mock.calls).toEqual([[3], [1]]);
    });
  });

  it('keeps the form with a total: the range of the total and the page of the pages', () => {
    render(Pagination, { paginationInfo: TOTAL, onPageChange: vi.fn() });

    expect(screen.getByText('1–20 of 54')).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 3')).toHaveClass('sr-only');
    expect(screen.getByText('1 / 3')).toHaveAttribute('aria-hidden', 'true');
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
