import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { createRawSnippet } from 'svelte';
import type { Row } from '@tanstack/table-core';
import { render, textSnippet } from '@test/render.ts';
// The fixture pins the generic row type.
import DataTable from './DataTable.fixture.svelte';
import { columns, data, type Datum } from './data-table.fixture.ts';
import type { DataTableColumn, DataTableFeatures } from './data-table.ts';

const gridTemplateOf = (row: HTMLElement) => row.style.gridTemplateColumns;

const logsSnippet = createRawSnippet<[Row<DataTableFeatures, Datum>]>(row => ({
  render: () => `<span>logs for ${row().original.name}</span>`,
}));

describe('DataTable', () => {
  it('renders one column header per column and one row per datum', () => {
    render(DataTable, { columns, data });

    expect(screen.getAllByRole('columnheader').map(h => h.textContent?.trim())).toEqual([
      'Name',
      'Status',
    ]);
    expect(screen.getByText('build')).toBeInTheDocument();
    expect(screen.getByText('deploy')).toBeInTheDocument();
  });

  it('marks each row for code outside, not the header', () => {
    const { container } = render(DataTable, { columns, data });

    expect(container.querySelectorAll('[data-part="data-table-row"]')).toHaveLength(data.length);
  });

  it('gives a data row a minimum height of 56 px, not the header row nor the expanded row', () => {
    const { container } = render(DataTable, {
      columns,
      data,
      isRowExpanded: (row: Datum) => row.id === 'p-1',
      expandedContent: logsSnippet,
    });

    const [header, first, expanded, second] = screen.getAllByRole('row');
    expect(first).toHaveClass('min-h-14');
    expect(second).toHaveClass('min-h-14');
    expect(header).not.toHaveClass('min-h-14');
    expect(expanded).toHaveTextContent('logs for build');
    expect(expanded).not.toHaveClass('min-h-14');
    expect(container.querySelectorAll('.min-h-14')).toHaveLength(data.length);
  });

  it('gives the empty row no minimum height: its state has its own', () => {
    const { container } = render(DataTable, { columns, data: [] });

    expect(container.querySelector('.min-h-14')).toBeNull();
  });

  it('shows a single "No results" row for an empty dataset, not an empty body', () => {
    render(DataTable, { columns, data: [] });

    expect(screen.getByRole('heading', { level: 3, name: 'No results' })).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(2);
  });

  it('shows the shared compact empty state under the header, which stays', () => {
    const { container } = render(DataTable, { columns, data: [] });

    expect(container.querySelector('[data-slot="empty-state"]')).toHaveAttribute(
      'data-size',
      'compact',
    );
    expect(screen.getAllByRole('columnheader')).toHaveLength(columns.length);
  });

  it('does not mark the empty row as a data row: the pagination measures only real rows', () => {
    const { container } = render(DataTable, { columns, data: [] });

    expect(container.querySelector('[data-part="data-table-row"]')).toBeNull();
  });

  it('shows the empty state of the page in place of the default one', () => {
    render(DataTable, { columns, data: [], empty: textSnippet('No role matches') });

    expect(screen.getByText('No role matches')).toBeInTheDocument();
    expect(screen.queryByText('No results')).not.toBeInTheDocument();
  });

  it('calls onRowClick with the clicked row, carrying the original datum', async () => {
    const onRowClick = vi.fn();
    render(DataTable, { columns, data, onRowClick });

    await userEvent.click(screen.getByText('deploy'));

    expect(onRowClick).toHaveBeenCalledOnce();
    expect(onRowClick.mock.calls[0][0].original).toEqual(data[1]);
  });

  it('does not blow up on a click when no onRowClick was given', async () => {
    render(DataTable, { columns, data });

    await userEvent.click(screen.getByText('deploy'));

    expect(screen.getByText('deploy')).toBeInTheDocument();
  });

  it('marks only the rows isRowSelected accepts, via data-state', () => {
    render(DataTable, { columns, data, isRowSelected: (row: Datum) => row.id === 'p-2' });

    const [, first, second] = screen.getAllByRole('row'); // [header, ...body]
    expect(first).not.toHaveAttribute('data-state', 'selected');
    expect(second).toHaveAttribute('data-state', 'selected');
  });

  it('renders expandedContent as an extra row, and only for the expanded ones', () => {
    render(DataTable, {
      columns,
      data,
      isRowExpanded: (row: Datum) => row.id === 'p-1',
      expandedContent: logsSnippet,
    });

    expect(screen.getByText(/logs for/)).toHaveTextContent('logs for build');
    expect(screen.queryByText('logs for deploy')).toBeNull();
    // header + 2 data rows + 1 expansion row
    expect(screen.getAllByRole('row')).toHaveLength(4);
  });

  it('ignores isRowExpanded when no expandedContent snippet was given', () => {
    render(DataTable, { columns, data, isRowExpanded: () => true });

    expect(screen.getAllByRole('row')).toHaveLength(3);
  });

  it('uses getRowId so rows keep their identity across a reorder', async () => {
    const getRowId = (row: Datum) => row.id;
    const { rerender } = render(DataTable, { columns, data, getRowId });
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('build');

    await rerender({ columns, data: [...data].reverse(), getRowId });

    expect(screen.getAllByRole('row')[1]).toHaveTextContent('deploy');
  });

  it('fades in a row that comes after the first render, not the first rows', async () => {
    const getRowId = (row: Datum) => row.id;
    const { rerender } = render(DataTable, { columns, data, getRowId });
    const animated = () =>
      (vi.mocked(Element.prototype.animate).mock.contexts as Element[])
        .filter(node => node.tagName === 'TR')
        .map(node => node.textContent);
    expect(animated()).toEqual([]);

    await rerender({ columns, data: [{ id: 'p-3', name: 'lint', status: 'pending' }, ...data], getRowId });

    expect(animated()).toEqual([expect.stringContaining('lint')]);
  });

  it('puts the grid template on every row, header included', () => {
    render(DataTable, {
      columns: [
        { id: 'name', header: 'Name', accessorKey: 'name', size: 200, minSize: 80 },
        { id: 'status', header: 'Status', accessorKey: 'status' },
      ] satisfies DataTableColumn<Datum>[],
      data,
    });

    const expected = 'minmax(80px, 200px) minmax(0px, 1fr)';
    for (const row of screen.getAllByRole('row')) {
      expect(gridTemplateOf(row)).toBe(expected);
    }
  });

  it('pins the table to the summed minimums so the sticky header tracks a horizontal scroll', () => {
    render(DataTable, {
      columns: [
        { id: 'name', header: 'Name', accessorKey: 'name', minSize: 120 },
        { id: 'status', header: 'Status', accessorKey: 'status', minSize: 80 },
      ] satisfies DataTableColumn<Datum>[],
      data,
    });

    expect(screen.getByRole('table')).toHaveStyle({ minWidth: '200px' });
  });

  it('leaves min-width unset when no column declares a minimum', () => {
    render(DataTable, { columns, data });

    expect(screen.getByRole('table').style.minWidth).toBe('');
  });

  it('puts the header and the cells of a column at the left, unless its meta.align says right', () => {
    render(DataTable, {
      columns: [
        { id: 'name', header: 'Name', accessorKey: 'name', meta: { align: 'right' } },
        { id: 'status', header: 'Status', accessorKey: 'status' },
      ] satisfies DataTableColumn<Datum>[],
      data,
    });

    const [name, status] = screen.getAllByRole('columnheader');
    expect(name).toHaveClass('text-right', 'justify-end');
    expect(status).toHaveClass('text-left', 'justify-start');
    const [nameCell, statusCell] = screen.getAllByRole('cell');
    expect(nameCell).toHaveClass('text-right');
    expect(statusCell).toHaveClass('text-left');
  });

  it('keeps the name of a column with srOnlyHeader for the screen readers only', () => {
    render(DataTable, {
      columns: [
        { id: 'name', header: 'Name', accessorKey: 'name' },
        { id: 'actions', header: 'Actions', cell: () => 'run', meta: { srOnlyHeader: true } },
      ] satisfies DataTableColumn<Datum>[],
      data,
    });

    expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument();
    expect(screen.getByText('Actions')).toHaveClass('sr-only');
    expect(screen.getByText('Name')).not.toHaveClass('sr-only');
  });

  it('gives the classes of meta.class to the header and to each cell of its column only', () => {
    render(DataTable, {
      columns: [
        { id: 'name', header: 'Name', accessorKey: 'name', meta: { class: 'pl-2 pr-3' } },
        { id: 'status', header: 'Status', accessorKey: 'status' },
      ] satisfies DataTableColumn<Datum>[],
      data,
    });

    const [nameHead, statusHead] = screen.getAllByRole('columnheader');
    expect(nameHead).toHaveClass('pl-2', 'pr-3');
    expect(statusHead).not.toHaveClass('pl-2');
    const [build, running] = screen.getAllByRole('cell');
    expect(build).toHaveClass('pl-2', 'pr-3');
    expect(running).not.toHaveClass('pl-2');
  });
});
