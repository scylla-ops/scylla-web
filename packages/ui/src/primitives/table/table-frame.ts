/** The frame of a table: `TableFrame` and the table form of `ListSkeleton` share it. */
export const TABLE_FRAME_CLASS =
  'relative w-full overflow-x-auto rounded-2xl border border-border bg-card p-1.5';

/** The space between two rows of a table, and between the header and the first row. */
export const TABLE_ROW_GAP_PX = 2;

/**
 * The head and the cells of the column of the names in a `Table`: it takes half of the table, or
 * what the other columns leave, and a long name ends with an ellipsis. Without it, one long name
 * makes the table wider than its frame, and the actions go out of view.
 */
export const TABLE_NAME_COLUMN_CLASS = 'w-1/2 min-w-44 max-w-0';

/**
 * The same for a column of long texts, in a frame below 768 px only (`@container` on the
 * `TableFrame`): a window of 1024 px with the sidebar open. Its texts are in a `truncate` part.
 */
export const TABLE_TEXT_COLUMN_CLASS = '@max-3xl:w-1/4 @max-3xl:min-w-36 @max-3xl:max-w-0';
