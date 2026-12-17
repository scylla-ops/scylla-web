import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createPagination } from '../pagination.state.svelte.ts';

class ResizeObserverMock {
  static instances: ResizeObserverMock[] = [];
  callback: ResizeObserverCallback;
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    ResizeObserverMock.instances.push(this);
  }

  fire(height: number) {
    this.callback([{ contentRect: { height } } as unknown as ResizeObserverEntry], this);
  }
}

beforeEach(() => {
  ResizeObserverMock.instances = [];
  vi.stubGlobal('ResizeObserver', ResizeObserverMock);
});

const attach = (measure: ReturnType<typeof createPagination>['measure'], height = 0) => {
  const node = document.createElement('div');
  vi.spyOn(node, 'clientHeight', 'get').mockReturnValue(height);
  return measure(node);
};

describe('createPagination', () => {
  it('defaults to page 1 and a flat page size without a responsive container', () => {
    const pagination = createPagination();

    expect(pagination.page).toBe(1);
    expect(pagination.pageSize).toBe(10);
    expect(pagination.paginationParams).toEqual({ page: 1, pageSize: 10 });
  });

  it('is ready right away without a responsive container', () => {
    expect(createPagination().isPageSizeReady).toBe(true);
  });

  it('is not ready until the responsive container has been measured', () => {
    const pagination = createPagination({ responsive: true });
    expect(pagination.isPageSizeReady).toBe(false);

    attach(pagination.measure);

    expect(pagination.isPageSizeReady).toBe(true);
  });

  it('is ready right away when an explicit initialPageSize opts out of measuring', () => {
    const pagination = createPagination({ responsive: true, initialPageSize: 15 });

    expect(pagination.isPageSizeReady).toBe(true);
  });

  it('sizes to the responsive container once attached, instead of the flat default', () => {
    const pagination = createPagination({ responsive: true, rowHeight: 60, headerHeight: 40 });

    attach(pagination.measure, 640);
    expect(pagination.pageSize).toBe(10);

    ResizeObserverMock.instances[0].fire(1240);
    expect(pagination.pageSize).toBe(20);
  });

  it('knows its size on attach, without waiting for the observer to fire', () => {
    const pagination = createPagination({ responsive: true, rowHeight: 60, headerHeight: 40 });

    attach(pagination.measure, 1240);

    // No observer callback yet: the height came from `clientHeight`.
    expect(pagination.pageSize).toBe(20);
  });

  it('lets an explicit initialPageSize win over a responsive container', () => {
    const pagination = createPagination({ responsive: true, initialPageSize: 15 });

    attach(pagination.measure, 640);

    expect(pagination.pageSize).toBe(15);
  });

  it('honors the initial page and page size', () => {
    const pagination = createPagination({ initialPage: 3, initialPageSize: 25 });

    expect(pagination.page).toBe(3);
    expect(pagination.pageSize).toBe(25);
  });

  it('clamps a page below 1 up to 1', () => {
    const pagination = createPagination();

    pagination.setPage(0);
    expect(pagination.page).toBe(1);

    pagination.setPage(-5);
    expect(pagination.page).toBe(1);
  });

  it('clamps a page size to [1, 100] and returns to page 1', () => {
    const pagination = createPagination();
    pagination.setPage(4);

    pagination.setPageSize(500);
    expect(pagination.pageSize).toBe(100);
    expect(pagination.page).toBe(1);

    pagination.setPageSize(0);
    expect(pagination.pageSize).toBe(1);
  });

  it('pins the size once the user picks one, even on a responsive container', () => {
    const pagination = createPagination({ responsive: true, rowHeight: 60, headerHeight: 40 });
    attach(pagination.measure, 640);

    pagination.setPageSize(25);
    ResizeObserverMock.instances[0].fire(1240);

    expect(pagination.pageSize).toBe(25);
  });

  it('follows the measure again when the user picks auto', () => {
    const pagination = createPagination({ responsive: true, rowHeight: 60, headerHeight: 40 });
    attach(pagination.measure, 640);
    pagination.setPageSize(25);
    expect(pagination.pageSizeChoice).toBe(25);

    pagination.setPageSize('auto');

    expect(pagination.pageSizeChoice).toBe('auto');
    expect(pagination.pageSize).toBe(10);
  });

  it('starts on a saved size, and can go back to the measure', () => {
    const pagination = createPagination({
      responsive: true,
      rowHeight: 60,
      headerHeight: 40,
      initialPageSize: 50,
    });
    attach(pagination.measure, 640);
    expect(pagination.pageSize).toBe(50);

    pagination.setPageSize('auto');

    expect(pagination.pageSize).toBe(10);
  });

  it('opens the initial page of a link at the size of its first measure', () => {
    // A link to page 3: rows 21 to 30 once 640 px hold 10 rows, not rows 11 to 15 of the default.
    const pagination = createPagination({
      responsive: true,
      rowHeight: 60,
      headerHeight: 40,
      initialPage: 3,
    });
    attach(pagination.measure, 640);

    expect(pagination.paginationParams).toEqual({ page: 3, pageSize: 10 });
  });

  it('keeps the first row of the page on screen when the window grows or shrinks', () => {
    // Rows of 60 under a 40 px header: 640 px hold 10 rows, 1240 px hold 20, 340 px hold 5.
    const pagination = createPagination({ responsive: true, rowHeight: 60, headerHeight: 40 });
    attach(pagination.measure, 640);
    pagination.setPage(3);
    // Rows 21 to 30.

    ResizeObserverMock.instances[0].fire(1240);
    // Rows 21 to 40: page 2 of 20.
    expect(pagination.paginationParams).toEqual({ page: 2, pageSize: 20 });

    ResizeObserverMock.instances[0].fire(340);
    // Rows 21 to 25: the row the user was on, not row 6 of page 2.
    expect(pagination.paginationParams).toEqual({ page: 5, pageSize: 5 });
  });

  it('starts a page the user picks at its own first row', () => {
    const pagination = createPagination({ responsive: true, rowHeight: 60, headerHeight: 40 });
    attach(pagination.measure, 640);
    pagination.setPage(3);
    ResizeObserverMock.instances[0].fire(1240);

    pagination.setPage(3);
    ResizeObserverMock.instances[0].fire(640);

    // Rows 41 to 50: the page 3 of 20 rows began at row 41.
    expect(pagination.page).toBe(5);
  });

  it('sizes the page with the rows on screen when they are taller than the estimate', () => {
    const pagination = createPagination({ responsive: true, rowHeight: 60, headerHeight: 40 });
    const node = document.createElement('div');
    vi.spyOn(node, 'clientHeight', 'get').mockReturnValue(640);
    const row = document.createElement('tr');
    row.dataset.part = 'data-table-row';
    row.getBoundingClientRect = () => ({ height: 80 }) as DOMRect;
    node.append(row);

    pagination.measure(node);

    // (640 - 40) / 80: 7 rows, not the 10 of the estimate.
    expect(pagination.pageSize).toBe(7);
  });

  it('has no paginationInfo until the server has reported some', () => {
    expect(createPagination().paginationInfo).toBeUndefined();
  });

  it('derives hasNext/hasPrevious from the current page, not from the server', () => {
    const pagination = createPagination({ initialPageSize: 10 });
    pagination.updatePaginationInfo({
      totalCount: 30,
      totalPages: 3,
      page: 1,
      pageSize: 10,
      hasNext: false,
      hasPrevious: false,
    });

    expect(pagination.paginationInfo).toMatchObject({ page: 1, hasNext: true, hasPrevious: false });

    pagination.setPage(3);

    expect(pagination.paginationInfo).toMatchObject({ page: 3, hasNext: false, hasPrevious: true });
  });

  it('snaps back to the last page when the current one no longer exists', () => {
    const pagination = createPagination({ initialPage: 5, initialPageSize: 10 });

    pagination.updatePaginationInfo({
      totalCount: 20,
      totalPages: 2,
      page: 5,
      pageSize: 10,
      hasNext: false,
      hasPrevious: true,
    });

    expect(pagination.page).toBe(2);
  });

  it('leaves the page alone when totalPages is 0 — an empty result set, not an overshoot', () => {
    const pagination = createPagination({ initialPage: 3, initialPageSize: 10 });

    pagination.updatePaginationInfo({
      totalCount: 0,
      totalPages: 0,
      page: 3,
      pageSize: 10,
      hasNext: false,
      hasPrevious: true,
    });

    expect(pagination.page).toBe(3);
  });

  it('stops observing when the container goes away', () => {
    const pagination = createPagination({ responsive: true });
    const handle = attach(pagination.measure, 640);

    handle?.();

    expect(ResizeObserverMock.instances[0].disconnect).toHaveBeenCalled();
  });

  it('keeps the page size when the container goes away: it is part of a query key', () => {
    const pagination = createPagination({ responsive: true, rowHeight: 60, headerHeight: 40 });
    const handle = attach(pagination.measure, 640);

    handle?.();

    expect(pagination.isPageSizeReady).toBe(true);
    expect(pagination.pageSize).toBe(10);
  });
});
