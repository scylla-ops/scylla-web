import { getContext, setContext } from 'svelte';

/**
 * `default`: the inset design of a table. `compact`: a dense table with fixed sizes (a widget):
 * no row gap, no header pill, no cell padding, no row hover. The caller sets the row height.
 */
export type TableDensity = 'default' | 'compact';

const DENSITY = Symbol('table-density');

/** `Table` gives its density to its parts. */
export const setTableDensity = (density: () => TableDensity) => setContext(DENSITY, density);

/** The density of the table around a part, as a getter: a part outside a `Table` is `default`. */
export const getTableDensity = (): (() => TableDensity) =>
  getContext<(() => TableDensity) | undefined>(DENSITY) ?? (() => 'default');
