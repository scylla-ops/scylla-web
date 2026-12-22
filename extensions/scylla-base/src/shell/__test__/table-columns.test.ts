import { describe, it, expect } from 'vitest';
import { minTableWidthOf } from '@scylla/ui';

/**
 * Reads the columns of each `DataTable` of scylla-base: a table that joins is checked with no
 * test to write.
 */

interface Column {
  id?: string;
  size?: number;
  minSize?: number;
  meta?: Record<string, unknown>;
}
type ColumnsOf = (cells: object, options: object) => Column[];

/** The room of a table in a window of 1024 px, with the second sidebar open. */
const ROOM_AT_1024_PX = 664;

/** A ratchet: an entry leaves when its table fits. */
const WIDER_THAN_1024: Readonly<Record<string, string>> = {
  connectionColumns: 'The events have a column of their own.',
};

const modules = import.meta.glob<Record<string, ColumnsOf>>('../../features/**/*.columns.ts', {
  eager: true,
});
const tables = Object.values(modules).flatMap(module =>
  Object.entries(module)
    .filter(([name]) => name.endsWith('Columns'))
    .map(([name, columnsOf]) => ({ name, columns: columnsOf({}, { withSource: false }), columnsOf })),
);

const isFixed = ({ size, minSize }: Column) => size !== undefined && size === minSize;

describe('the columns of a table', () => {
  it('are found for each list on DataTable', () => {
    const names = tables.map(({ name }) => name);
    expect(names).toEqual(expect.arrayContaining(['jobColumns', 'pipelineColumns', 'userColumns']));
    expect(names.length).toBeGreaterThanOrEqual(7);
  });

  it.each(tables)('$name: one has no size, or a fixed one grows', ({ columns, columnsOf }) => {
    for (const list of [columns, columnsOf({}, { withSource: true })]) {
      if (list.some(isFixed)) expect(list.some(({ size }) => size === undefined)).toBe(true);
    }
  });

  it.each(tables)('$name: the actions are last, fixed, with a header to hear', ({ columns }) => {
    const actions = columns.findIndex(({ id }) => id === 'actions');
    if (actions === -1) return;

    expect(actions).toBe(columns.length - 1);
    // 32 px for each control, 4 px between them, 16 px on each side.
    expect([64, 100]).toContain(columns[actions].size);
    expect(isFixed(columns[actions])).toBe(true);
    expect(columns[actions].meta).toEqual({ align: 'right', card: 'actions', srOnlyHeader: true });
  });

  it('fit in a window of 1024 px, with no sideways scroll', () => {
    const wider = tables
      .filter(({ columns }) => minTableWidthOf(columns) > ROOM_AT_1024_PX)
      .map(({ name }) => name);

    expect(wider).toEqual(Object.keys(WIDER_THAN_1024));
  });
});
