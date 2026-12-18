// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as composites from '../index.ts';
import * as primitives from '../primitives/index.ts';

const STORIES = join(dirname(fileURLToPath(import.meta.url)), '../../../../catalog/src');
const IMPORT = /import\s*\{([^}]*)\}\s*from\s*'(@scylla\/ui(?:\/primitives)?)'/g;

const entries = readdirSync(STORIES, { recursive: true, encoding: 'utf8' })
  .filter(path => path.endsWith('.stories.svelte'))
  .map(path => ({ path, source: readFileSync(join(STORIES, path), 'utf8') }));
const stories = entries.map(({ source }) => source);

/** The JSDoc above `defineMeta` is the description of the Docs page of the entry. */
const DESCRIBED_META = /\/\*\*(?:(?!\*\/)[\s\S])+\*\/\s*const \{ Story \} = defineMeta\(/;

/** The names that the stories import from an entry point: a story imports what it shows. */
const shownFrom = (entry: string): Set<string> =>
  new Set(
    stories.flatMap(source =>
      [...source.matchAll(IMPORT)]
        .filter(([, , from]) => from === entry)
        .flatMap(([, names]) => names.split(','))
        .map(name => name.trim())
        .filter(name => name && !name.startsWith('type '))
        .map(name => name.split(/\s+as\s+/)[0]),
    ),
  );

/** A component is a PascalCase function. The other PascalCase values are enums. */
const componentsOf = (module: Record<string, unknown>): string[] =>
  Object.keys(module).filter(name => /^[A-Z]/.test(name) && typeof module[name] === 'function');

describe('the catalog of @scylla/ui', () => {
  it('reads the stories of the catalog', () => {
    expect(shownFrom('@scylla/ui/primitives')).toContain('Button');
  });

  it.each([
    ['@scylla/ui', composites],
    ['@scylla/ui/primitives', primitives],
  ])('has an entry for each component of %s', (entry, module) => {
    const shown = shownFrom(entry);
    const missing = componentsOf(module).filter(name => !shown.has(name));

    expect(missing, `add a story in catalog/src that imports it from '${entry}'`).toEqual([]);
  });

  it('describes each entry on its Docs page', () => {
    const undescribed = entries.filter(({ source }) => !DESCRIBED_META.test(source));

    expect(
      undescribed.map(({ path }) => path),
      'write a JSDoc above `defineMeta`: when to use the component',
    ).toEqual([]);
  });
});
