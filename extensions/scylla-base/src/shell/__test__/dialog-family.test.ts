// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parse } from 'svelte/compiler';

/**
 * Reads the markup of each component: a layout has no type. Each dialog of the app takes its
 * width from the scale of `ScyllaDialog` (`size`), never from a `max-w-` class
 * (`@scylla/ui`, "A modal").
 */

const WORKSPACE = join(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const ROOTS = ['extensions', 'packages/ui/src', 'catalog/src'];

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
  end: number;
  attributes?: Node[];
}

/** Each component node with this name, in any block of the markup. */
const componentsNamed = (root: unknown, name: string): Node[] => {
  const found: Node[] = [];
  const seen = new Set<unknown>();
  const visit = (value: unknown) => {
    if (!value || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    const node = value as Node;
    if (node.type === 'Component' && node.name === name) found.push(node);
    Object.values(value).forEach(visit);
  };
  visit(root);
  return found;
};

const dialogClasses = [...sources]
  .filter(([, source]) => source.includes('<ScyllaDialog'))
  .flatMap(([path, source]) => {
    const ast = parse(source, { modern: true, filename: path });
    return componentsNamed(ast.fragment, 'ScyllaDialog').map(dialog => {
      const attribute = dialog.attributes?.find(
        attr => attr.type === 'Attribute' && attr.name === 'class',
      );
      return {
        at: `${path}: <ScyllaDialog> at ${dialog.start}`,
        classes: attribute ? source.slice(attribute.start, attribute.end) : '',
      };
    });
  });

describe('the family of dialogs', () => {
  it('finds the dialogs of the app', () => {
    expect(dialogClasses.length).toBeGreaterThan(30);
  });

  it('gives a ScyllaDialog its width with `size`, never with a max-w class', () => {
    const offenders = dialogClasses
      .filter(dialog => /(?:^|[\s'"`:])max-w-/.test(dialog.classes))
      .map(dialog => `${dialog.at}: ${dialog.classes}`);

    expect(offenders).toEqual([]);
  });
});
