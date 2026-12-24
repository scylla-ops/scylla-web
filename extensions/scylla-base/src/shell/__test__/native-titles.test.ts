// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parse, type AST } from 'svelte/compiler';

/**
 * A native `title` comes late, in the look of the browser, and never for a finger or the keyboard.
 * An element gives its hint in `data-hint`: `HintHost` of `@scylla/ui` shows it.
 */

const WORKSPACE = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', '..');

/** These pass their attributes to an element. A component with its own `title` prop is not here. */
const PASS_ON = new Set([
  'Badge',
  'Button',
  'CardTitle',
  'Checkbox',
  'Chip',
  'DropdownMenuItem',
  'IconButton',
  'PopoverTrigger',
  'TableCell',
  'TableHead',
  'ToggleGroupItem',
  'WidgetLink',
]);
/** The title of a frame is its name for a screen reader. */
const NAMED_BY_TITLE = new Set(['iframe']);

const components = ['packages', 'extensions'].flatMap(dir =>
  readdirSync(join(WORKSPACE, dir), { recursive: true, encoding: 'utf8' })
    .filter(path => path.endsWith('.svelte') && !path.includes('node_modules'))
    .map(path => `${dir}/${path.replaceAll('\\', '/')}`),
);

const titlesOf = (at: string): string[] => {
  const source = readFileSync(join(WORKSPACE, at), 'utf8');
  if (!/\btitle\b/.test(source)) return [];
  const found: string[] = [];
  const seen = new WeakSet<object>();
  const visit = (value: unknown): void => {
    if (!value || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) return value.forEach(visit);
    const node = value as AST.Component | AST.RegularElement;
    const element =
      (node.type === 'RegularElement' && !NAMED_BY_TITLE.has(node.name)) ||
      (node.type === 'Component' && PASS_ON.has(node.name));
    if (element && node.attributes.some(one => one.type === 'Attribute' && one.name === 'title')) {
      found.push(`${at}:${source.slice(0, node.start).split('\n').length} <${node.name}>`);
    }
    Object.values(value).forEach(visit);
  };
  visit(parse(source, { modern: true, filename: at }).fragment);
  return found;
};

describe('the hints of the app', () => {
  it('are in `data-hint`, never in a native `title`', () => {
    expect(components.length).toBeGreaterThan(400);
    expect(components.flatMap(titlesOf)).toEqual([]);
  });
});
