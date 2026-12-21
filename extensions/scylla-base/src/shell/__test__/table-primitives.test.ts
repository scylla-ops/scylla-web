// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parse } from 'svelte/compiler';

/**
 * Reads the markup of each component: a table has no type. A table of the app uses the parts of
 * `Table` (`@scylla/ui/primitives`) or `DataTable`, never a `<table>` by hand (`@scylla/ui`,
 * "A table that `DataTable` cannot express").
 */

const WORKSPACE = join(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const ROOTS = [
  'extensions',
  'packages/ui/src',
  'packages/core/src',
  'sdks',
  'catalog/src',
  'apps/web/src',
];
const RULE =
  'Never a <table> by hand: use Table and its parts (@scylla/ui/primitives) or DataTable. ' +
  'See packages/ui/AGENTS.md, "A table that DataTable cannot express".';

/** The files that draw the `<table>` element for the others. */
const TABLE_PRIMITIVES = [
  'packages/ui/src/primitives/table/table.svelte',
  'packages/ui/src/data-display/DataTable/DataTable.svelte',
];

const sources = new Map(
  ROOTS.flatMap(root =>
    readdirSync(join(WORKSPACE, root), { recursive: true, encoding: 'utf8' })
      .map(path => `${root}/${path.replaceAll('\\', '/')}`)
      .filter(path => path.endsWith('.svelte') && !path.includes('/node_modules/'))
      .map(path => [path, readFileSync(join(WORKSPACE, path), 'utf8')] as const),
  ),
);

interface Node {
  type?: string;
  name?: string;
  start: number;
}

/** Each `<table>` element, in any block of the markup. */
const tablesIn = (root: unknown): Node[] => {
  const found: Node[] = [];
  const seen = new Set<unknown>();
  const visit = (value: unknown) => {
    if (!value || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    const node = value as Node;
    if (node.type === 'RegularElement' && node.name === 'table') found.push(node);
    Object.values(value).forEach(visit);
  };
  visit(root);
  return found;
};

const tables = [...sources]
  .filter(([, source]) => source.includes('<table'))
  .flatMap(([path, source]) =>
    tablesIn(parse(source, { modern: true, filename: path }).fragment).map(table => ({
      path,
      at: `${path}: <table> at character ${table.start}`,
    })),
  );

describe('the tables of the app', () => {
  it('reads the components of the workspace', () => {
    expect(sources.size).toBeGreaterThan(500);
  });

  it('draws a <table> only in the table primitives', () => {
    const offenders = tables
      .filter(table => !TABLE_PRIMITIVES.includes(table.path))
      .map(table => table.at);

    expect(offenders, RULE).toEqual([]);
  });

  it('keeps no stale entry in the list of the table primitives', () => {
    const stale = TABLE_PRIMITIVES.filter(path => !tables.some(table => table.path === path));

    expect(stale, 'This file draws no <table>: remove it from TABLE_PRIMITIVES.').toEqual([]);
  });
});
