// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/** One format for a duration, an age and an empty value: `shared/utils/date-utils.ts`. */

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DATE_UTILS = 'shared/utils/date-utils.ts';
/** The units of a size, not of a time. */
const SIZE_UNITS = [
  'features/apps/presentation/presenters/runner-figures.presenter.ts',
  'features/user/presentation/presenters/data-export.presenter.ts',
];

const sources = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .map(path => path.replaceAll('\\', '/'))
  .filter(
    path => /\.(svelte|ts)$/.test(path) && !/\.test\.ts$|\/locales\/|^generated\//.test(path),
  )
  .map(path => ({ path, source: readFileSync(join(SRC, path), 'utf8') }));
const pathsWith = (pattern: RegExp): string[] =>
  sources.filter(({ source }) => pattern.test(source)).map(({ path }) => path);

describe('the durations and the empty values', () => {
  it('get their units from one file', () => {
    expect(sources.length).toBeGreaterThan(1000);
    expect(pathsWith(/unitDisplay/).sort()).toEqual(SIZE_UNITS);
  });

  it('have one mark for "no value"', () => {
    // A dash alone: the text of an element, or the other branch of a value.
    const alone = />\s*[-–—]\s*<\/|(?:\?\?|\|\||[^\w\s'"]\s*\?|\s:)\s*'[–—]'/;

    expect(pathsWith(alone).filter(path => path !== DATE_UTILS)).toEqual([]);
  });

  it('have a no-break space between a number and its unit', () => {
    const messages = sources.filter(({ path }) => path.endsWith('.messages.ts'));
    const breakable = messages.flatMap(({ path, source }) =>
      [...source.matchAll(/(?:\d|\}|#) (?:h|d|min|s)(?![\p{L}\d])/gu)].map(
        ([found]) => `${path}: ${found}`,
      ),
    );

    expect(breakable).toEqual([]);
  });
});
