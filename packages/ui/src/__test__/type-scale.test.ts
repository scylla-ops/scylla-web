// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const WORKSPACE = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
/** The limits of a class: a class string can take more than one line. */
const LIMITS = /[\s"'`{}]+/;
/** `md:`, `data-[state=open]:`. The colon of `text-[length:13px]` is in the value. */
const VARIANTS = /^(?:(?:\[[^\]]*\]|[^[:])+:)+/;
/** The words of a comment are not classes. */
const COMMENTS = /<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm;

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
    readFileSync(join(WORKSPACE, path), 'utf8')
      .replace(COMMENTS, '')
      .split(LIMITS)
      .filter(token => matches(token.replace(VARIANTS, '').replace(/^!|!$/g, '')))
      .map(token => `${path}: ${token}`),
  );

/** The sizes out of the scale: the start of a path, and its reason. */
const ALLOWED_SIZES: Readonly<Record<string, string>> = {
  'extensions/scylla-base/src/features/pipeline/presentation/ui/editor/blueprint/canvas/':
    'a node has a computed size, and its zoom scales its text',
  'extensions/scylla-base/src/features/jobs/presentation/ui/JobDetails/JobGraph/JobGraphNode.svelte':
    'the same node, in the graph of a job',
  'extensions/scylla-base/src/shared/presentation/ui/data-display/IdentityAvatar/IdentityAvatar.svelte':
    'the letter of an avatar of 16 px',
};

describe('the size of a text', () => {
  const isArbitrary = (utility: string) => /^text-\[(length:)?[\d.]+(px|rem)\]/.test(utility);

  it('is a size of the scale', () => {
    const allowed = Object.keys(ALLOWED_SIZES);
    const others = classesThat(isArbitrary).filter(
      found => !allowed.some(prefix => found.startsWith(prefix)),
    );
    expect(others).toEqual([]);
  });

  it('is 18 px in the title of a dialog only', () => {
    const DIALOG = /\/(ScreenStack|dialog-title|alert-dialog-title)\.svelte: /;
    expect(
      classesThat(utility => utility === 'text-lg').filter(found => !DIALOG.test(found)),
    ).toEqual([]);
  });

  it('has no exception that is not used', () => {
    const found = classesThat(isArbitrary);
    const unused = Object.keys(ALLOWED_SIZES).filter(
      prefix => !found.some(one => one.startsWith(prefix)),
    );
    expect(unused).toEqual([]);
  });
});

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
