/**
 * The values of a chart as a table: what the marks show, for a person who cannot see them or
 * cannot point at them (RGAA 1.6 and 12.11). The first column holds the row headers.
 */
export interface ChartData {
  /** The headers of the columns: the first one names the row headers (a day, an hour). */
  columns: readonly string[];
  rows: readonly ChartDataRow[];
  /** One sentence under the title of the dialog: the period, the unit. */
  description?: string;
}

export interface ChartDataRow {
  /** Stable in the table: a date, an hour, an id. */
  key: string;
  /** The row header: a day, an hour, a name. */
  label: string;
  /** One text for each column after the first one. */
  cells: readonly string[];
}
