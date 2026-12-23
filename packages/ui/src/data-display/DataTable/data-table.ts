import { columnSizingFeature } from '@tanstack/table-core';
import type { CellData, ColumnDef, RowData, TableFeatures } from '@tanstack/table-core';
import { TABLE_ROW_GAP_PX } from '../../primitives/table/table-frame.ts';
import { DEFAULT_ROW_HEIGHT } from '../../state/responsive-page-size.ts';

/**
 * The TanStack Table features `DataTable` uses. `columnSizingFeature` declares
 * `size` and `minSize`, read by `buildGridTemplate`. No column can be hidden.
 */
export const DATA_TABLE_FEATURES = { columnSizingFeature } as const;

export type DataTableFeatures = typeof DATA_TABLE_FEATURES;

/** A column definition, with the feature set already filled in. */
export type DataTableColumn<TData extends RowData, TValue extends CellData = CellData> = ColumnDef<
  DataTableFeatures,
  TData,
  TValue
>;

export type ColumnAlign = 'left' | 'center' | 'right';

/**
 * Where a column goes when the table is a list of cards. `title`: the top line, beside
 * the `actions`. `body`: full width under it. `meta`: the bottom line, after the column
 * header. `hidden`: not shown. A column without one is `meta`.
 */
export type CardSlot = 'title' | 'body' | 'meta' | 'actions' | 'hidden';

declare module '@tanstack/table-core' {
  /* eslint-disable @typescript-eslint/no-unused-vars */
  interface ColumnMeta<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
    TValue extends CellData = CellData,
  > {
    align?: ColumnAlign;
    card?: CardSlot;
    /** The classes of the header and of the cells of the column in a table, e.g. their padding. */
    class?: string;
    /** The header shows no text: only a screen reader reads it (the column of the row actions). */
    srOnlyHeader?: boolean;
  }
  /* eslint-enable @typescript-eslint/no-unused-vars */
}

export const alignClass: Record<ColumnAlign, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

export const headAlignClass: Record<ColumnAlign, string> = {
  left: 'justify-start',
  center: 'justify-center',
  right: 'justify-end',
};

export const cellAlignClass: Record<ColumnAlign, string> = {
  left: '',
  center: 'flex items-center justify-center',
  right: 'flex items-center justify-end',
};

/**
 * One grid track per column: `minmax(minSize, size)`, or `minmax(minSize, 1fr)`
 * without a `size`. When no column is flexible, `${size}fr` so the table still
 * fills its container.
 *
 * Read from the `columns` prop: `column.columnDef` defaults `size` to 150.
 */
export const buildGridTemplate = (columns: { size?: number; minSize?: number }[]): string => {
  const hasFlexibleColumn = columns.some(column => column.size === undefined);

  return columns
    .map(({ size, minSize }) => {
      const min = `${minSize ?? 0}px`;
      if (size === undefined) return `minmax(${min}, 1fr)`;
      return `minmax(${min}, ${hasFlexibleColumn ? `${size}px` : `${size}fr`})`;
    })
    .join(' ');
};

/** Below this width the columns do not fit: the table scrolls. */
export const minTableWidthOf = (columns: { minSize?: number }[]): number =>
  columns.reduce((total, column) => total + (column.minSize ?? 0), 0);

/** Below this container width each table is a list of cards. */
export const CARD_LAYOUT_WIDTH_PX = 640;

/** The padding (12 px) and the border (2 px) of the frame, left and right (`TABLE_FRAME_CLASS`). */
const FRAME_INSET_PX = 14;

/** Below this container width, this table is a list of cards: its columns do not fit in the frame. */
export const cardLayoutWidthOf = (columns: { minSize?: number }[]): number =>
  Math.max(CARD_LAYOUT_WIDTH_PX, minTableWidthOf(columns) + FRAME_INSET_PX);

/**
 * The height of a row of `DataTable`, with no gap: the `rowHeight` of the table form of
 * `ListSkeleton` on a page of `DataTable`. The page size counts the same row.
 */
export const DATA_TABLE_SKELETON_ROW_PX = DEFAULT_ROW_HEIGHT - TABLE_ROW_GAP_PX;

/** The usual height of a card of `DataTable`: the default `cardHeight` of `ListSkeleton`. */
export const DATA_TABLE_SKELETON_CARD_PX = 136;

/** The cells of a row, by card slot, in column order. */
export const groupByCardSlot = <
  TCell extends { column: { columnDef: { meta?: { card?: CardSlot } } } },
>(
  cells: TCell[],
): Record<Exclude<CardSlot, 'hidden'>, TCell[]> => {
  const slots: Record<Exclude<CardSlot, 'hidden'>, TCell[]> = {
    title: [],
    body: [],
    meta: [],
    actions: [],
  };
  for (const cell of cells) {
    const slot = cell.column.columnDef.meta?.card ?? 'meta';
    if (slot !== 'hidden') slots[slot].push(cell);
  }
  return slots;
};
