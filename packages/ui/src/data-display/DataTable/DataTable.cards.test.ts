import { describe, it, expect, vi, beforeEach } from 'vitest';
import { flushSync } from 'svelte';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { renderComponent } from '@tanstack/svelte-table';
import { render, textSnippet } from '@test/render.ts';
import DataTable from './DataTable.fixture.svelte';
import LayoutProbe from './LayoutProbe.fixture.svelte';
import { data, type Datum } from './data-table.fixture.ts';
import { CARD_LAYOUT_WIDTH_PX, type DataTableColumn } from './data-table.ts';

type Notify = (entries: Array<{ contentRect: { width: number } }>) => void;
let notify: Notify | null = null;

// The table measures its own box: the test decides how wide it is.
beforeEach(() => {
  notify = null;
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
});

const resizeTo = (width: number) => {
  notify?.([{ contentRect: { width } }]);
  flushSync();
};

const columns: DataTableColumn<Datum>[] = [
  { id: 'name', header: 'Name', accessorKey: 'name', meta: { card: 'title' } },
  { id: 'status', header: 'Status', accessorKey: 'status' },
  { id: 'secret', header: 'Secret', cell: () => 'hidden value', meta: { card: 'hidden' } },
  {
    id: 'layout',
    header: 'Layout',
    cell: () => renderComponent(LayoutProbe, {}),
    meta: { card: 'body' },
  },
];

const cards = () => screen.getAllByRole('listitem');

describe('DataTable as cards', () => {
  it('stays a table while its box is wide enough', () => {
    render(DataTable, { columns, data });
    resizeTo(CARD_LAYOUT_WIDTH_PX);

    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('becomes one card per row below the breakpoint, and a table again above it', () => {
    render(DataTable, { columns, data });

    resizeTo(375);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(cards()).toHaveLength(2);

    resizeTo(1024);
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('becomes cards when its columns do not fit in its frame, and follows its columns', async () => {
    const wide = [
      { ...columns[0], minSize: 400 },
      { ...columns[1], minSize: 376 },
    ] satisfies DataTableColumn<Datum>[];
    const { rerender } = render(DataTable, { columns: wide, data });

    resizeTo(790);
    expect(screen.getByRole('table')).toBeInTheDocument();
    resizeTo(789);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(cards()).toHaveLength(2);

    // The same box, with columns that fit in it.
    await rerender({ columns, data });
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('labels a meta cell with its column header, and drops hidden columns', () => {
    render(DataTable, { columns, data });
    resizeTo(375);

    const first = within(cards()[0]);
    expect(first.getByText('build')).toBeInTheDocument();
    expect(first.getByRole('term')).toHaveTextContent('Status');
    expect(first.getByRole('definition')).toHaveTextContent('running');
    expect(first.queryByText('hidden value')).not.toBeInTheDocument();
  });

  it('keeps a long word in the width of the card, also in a cell that stacks its content', () => {
    render(DataTable, { columns, data });
    resizeTo(375);

    // A stack that starts at the left gives each part the width of its longest text.
    for (const value of document.querySelectorAll('dd')) expect(value).toHaveClass('*:*:max-w-full');
  });

  it('puts the actions at the end of the top line of the card, with no label', () => {
    render(DataTable, {
      columns: [
        { id: 'name', header: 'Name', accessorKey: 'name', meta: { card: 'title' } },
        {
          id: 'actions',
          header: 'Actions',
          cell: () => 'run',
          meta: { card: 'actions', srOnlyHeader: true },
        },
      ] satisfies DataTableColumn<Datum>[],
      data,
    });
    resizeTo(375);

    const topLine = cards()[0].firstElementChild?.firstElementChild;
    expect(topLine?.firstElementChild).toHaveTextContent('build');
    expect(topLine?.lastElementChild).toHaveTextContent('run');
    expect(screen.queryByText('Actions')).not.toBeInTheDocument();
  });

  it('puts 8 px between two columns of actions: a focus ring does not touch the next control', () => {
    const column = (id: string) => ({ id, header: id, cell: () => id, meta: { card: 'actions' } });
    render(DataTable, {
      columns: [column('switch'), column('menu')] as DataTableColumn<Datum>[],
      data,
    });
    resizeTo(375);

    const actions = within(cards()[0]).getByText('switch').parentElement;
    expect(actions).toHaveTextContent('switch');
    expect(actions).toHaveTextContent('menu');
    expect(actions).toHaveClass('gap-2');
  });

  it('tells a cell it is in a card, so it can pick a denser rendering', () => {
    render(DataTable, { columns, data });
    expect(screen.getAllByText('in a table')).toHaveLength(2);

    resizeTo(375);
    expect(screen.getAllByText('in a card')).toHaveLength(2);
  });

  it('keeps tap-to-select: a click on a card calls onRowClick and the selection shows', async () => {
    const onRowClick = vi.fn();
    render(DataTable, {
      columns,
      data,
      onRowClick,
      isRowSelected: (datum: Datum) => datum.id === 'p-2',
    });
    resizeTo(375);

    await userEvent.click(screen.getByText('build'));
    expect(onRowClick.mock.calls[0][0].original.id).toBe('p-1');

    const states = cards().map(card => card.firstElementChild?.getAttribute('data-state'));
    expect(states).toEqual([null, 'selected']);
  });

  it('marks each card as a row, so that code outside can point at it', () => {
    const { container } = render(DataTable, { columns, data });
    resizeTo(375);

    expect(container.querySelectorAll('[data-part="data-table-row"]')).toHaveLength(2);
  });

  it('shows "No results" in card mode too, in a card that is not a row', () => {
    const { container } = render(DataTable, { columns, data: [] });
    resizeTo(375);

    expect(screen.getByRole('heading', { level: 3, name: 'No results' })).toBeInTheDocument();
    expect(container.querySelector('[data-part="data-table-row"]')).toBeNull();
  });

  it('fades in the card of the empty state when the last row goes, as a new row card does', async () => {
    const { rerender } = render(DataTable, { columns, data });
    resizeTo(375);
    const animated = () =>
      (vi.mocked(Element.prototype.animate).mock.contexts as Element[])
        .filter(node => node.tagName === 'LI')
        .map(node => node.textContent);

    await rerender({ columns, data: [] });

    expect(animated()).toEqual([expect.stringContaining('No results')]);
  });

  it('shows the empty state of the page in card mode too', () => {
    render(DataTable, { columns, data: [], empty: textSnippet('No role matches') });
    resizeTo(375);

    expect(screen.getByText('No role matches')).toBeInTheDocument();
    expect(screen.queryByText('No results')).not.toBeInTheDocument();
  });
});
