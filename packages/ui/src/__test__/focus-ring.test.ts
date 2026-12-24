// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const WORKSPACE = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
const STYLES = readFileSync(join(WORKSPACE, 'packages/ui/src/styles.css'), 'utf8');

const SOURCES = ['packages', 'extensions'].flatMap(root =>
  readdirSync(join(WORKSPACE, root), { recursive: true, encoding: 'utf8' })
    .map(file => join(root, file).replaceAll('\\', '/'))
    .filter(
      file =>
        /\.(?:svelte|ts)$/.test(file) &&
        !/node_modules|\/generated\/|\/locales\/|__test__|\.test\.ts$/.test(file),
    )
    .map(file => ({ file, source: readFileSync(join(WORKSPACE, file), 'utf8') })),
);

const CLASS_STRING = /(?<=["'`])[^"'`\n]*(?=["'`])/g;
const CONTROL = /<(?:button|a|[A-Z]\w*Trigger)\s(?:[^>{]|=>|\{(?:[^{}]|\{[^{}]*\})*\})*>/g;
const NO_OUTLINE = /(?<![\w:-])(?:focus-visible:|focus:)?outline-(?:none|hidden)(?![\w-])/;
const OWN_FOCUS = /focus-visible:(?:after:)?(?:-?outline-(?!none|hidden)|ring-|border-|bg-)/;

/** The buttons with no ring, and why. */
const NO_RING: Record<string, string> = {
  'extensions/scylla-base/src/shell/presentation/layout/ui/CommandBar/CommandBarContent.svelte':
    'the filters and the examples are no tab stop: the focus stays in the search field',
};

describe('the focus ring', () => {
  it('is one solid outline, for each control that has no ring of its own', () => {
    expect(STYLES).toMatch(/@apply border-border outline-ring;/);
    expect(STYLES).toMatch(
      /:where\(button, a\[href\], summary, input\[type='range'\], \[tabindex='0'\]\):focus-visible \{\s*outline: 2px solid var\(--ring\);\s*outline-offset: 2px;/,
    );
  });

  it('is never a pale ring alone: a ring with an alpha goes with a solid border', () => {
    const pale = SOURCES.flatMap(({ file, source }) =>
      (source.match(CLASS_STRING) ?? [])
        .filter(
          classes =>
            /focus-visible:ring-[a-z-]+\/\d/.test(classes) &&
            !classes.includes('focus-visible:border-ring'),
        )
        .map(classes => `${file}: ${classes}`),
    );
    expect(pale).toEqual([]);
  });

  it('is never turned off on a button or a link with nothing in its place', () => {
    const bare = SOURCES.flatMap(({ file, source }) =>
      (source.match(CONTROL) ?? [])
        .filter(tag => NO_OUTLINE.test(tag) && !OWN_FOCUS.test(tag))
        .map(() => file),
    );
    expect([...new Set(bare)]).toEqual(Object.keys(NO_RING));
  });
});
