// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const WORKSPACE = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
const CLASS_STRING = /(?<=["'`}])[^"'`{}\n]*(?=["'`{])/g;

const sources = ['apps', 'packages', 'sdks', 'extensions'].flatMap(dir =>
  readdirSync(join(WORKSPACE, dir), { recursive: true, encoding: 'utf8' })
    .map(path => `${dir}/${path.replaceAll('\\', '/')}`)
    .filter(
      path =>
        /\.(svelte|ts)$/.test(path) &&
        !/node_modules|dist\/|storybook-static|generated\/|\.test\.ts$/.test(path),
    ),
);

/** `path: class` for each class that `matches`, with its variants removed. */
const classesThat = (matches: (utility: string) => boolean) =>
  sources.flatMap(path =>
    (readFileSync(join(WORKSPACE, path), 'utf8').match(CLASS_STRING) ?? [])
      .flatMap(classes => classes.split(/\s+/))
      .filter(token => matches(token.replace(/^\S*:/, '').replace(/^!|!$/g, '')))
      .map(token => `${path}: ${token}`),
  );

describe('a section label', () => {
  /** The initials of an avatar, and the hex code of a color. */
  const CAPITALS = ['GitHubInstallChoice.svelte', 'ColorPicker.svelte'];
  /** The keys of a keyboard shortcut. */
  const SPACED = ['ContextMenu.svelte'];
  const outside = (files: string[]) => (found: string) =>
    !files.some(file => found.includes(`/${file}: `));

  it('is in sentence case, not in capitals', () => {
    expect(classesThat(utility => utility === 'uppercase').filter(outside(CAPITALS))).toEqual([]);
  });

  it('has the normal space between its letters', () => {
    const wide = classesThat(utility => /^tracking-(wide|wider|widest|\[)/.test(utility));
    expect(wide.filter(outside(SPACED))).toEqual([]);
  });
});
