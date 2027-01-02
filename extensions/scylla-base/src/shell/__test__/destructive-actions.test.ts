// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parse, type AST } from 'svelte/compiler';

/**
 * Reads the markup of each component: what an action does is in its label, and no type sees
 * it. An action that deletes, removes, revokes, disables or deactivates has the destructive
 * variant of `@scylla/ui`, so that it looks the same in a menu, a row, a header and a dialog.
 */

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const BUTTONS = new Set(['Button', 'IconButton', 'GatedButton', 'button']);
const ACTIONS = new Set([...BUTTONS, 'DropdownMenuItem']);
/** The parts whose content is the items of a menu. */
const MENUS = new Set(['DropdownMenuContent', 'RowActions']);
/** The message key of a label that takes something away starts with one of these words. */
const DESTRUCTIVE_KEY = /^(?:delete|remove|revoke|disable|deactivate)/;
const LABEL_KEY = /\bt\(\s*\w+\.(\w+)/g;
const HAND_MADE = /(?:^|[\s'"`:])!?(?:text|bg)-destructive\b/;

/** A ratchet, as `UNGATED_FEATURES`: an entry leaves when its control changes. */
const NOT_DESTRUCTIVE: Readonly<Record<string, string>> = {
  removeArgument: 'Removes a row of a form that is not saved yet.',
  removeVariable: 'Removes a row of a form that is not saved yet.',
  removePath: 'Removes a row of a form that is not saved yet.',
  removeInput: 'Removes a row of a form that is not saved yet.',
  removeRow: 'Removes a row of a form that is not sent yet.',
  removeChip: 'Removes a person from a list that is not sent yet.',
  removeDependency: 'Removes a value from a field of the pipeline draft.',
  removeRole: 'The cross of a chip of a role picker: the same card adds the role back.',
  removeInstanceAdmin: 'A change of role: the same button gives the role back.',
  removeLabel: 'The cross of a chip of a runner label: removes it from a list that is not saved yet.',
};

const walkDir = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .map(path => join(dir, path))
    .filter(path => path.endsWith('.svelte') && !path.endsWith('.fixture.svelte'));

type Element = AST.Component | AST.RegularElement;

const elementsOf = (root: AST.Fragment): Element[] => {
  const found: Element[] = [];
  const seen = new WeakSet<object>();
  const visit = (value: unknown): void => {
    if (!value || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) return value.forEach(visit);
    const node = value as { type?: unknown };
    if (node.type === 'Component' || node.type === 'RegularElement') found.push(node as Element);
    Object.values(value).forEach(visit);
  };
  visit(root);
  return found.sort((a, b) => a.start - b.start);
};

interface Action {
  at: string;
  name: string;
  keys: string[];
  destructive: boolean;
  handMade: boolean;
}

const readMarkup = (at: string, source: string) => {
  const elements = elementsOf(parse(source, { modern: true, filename: at }).fragment);
  const attribute = (element: Element, name: string): string => {
    const found = element.attributes.find(attr => attr.type === 'Attribute' && attr.name === name);
    return found ? source.slice(found.start, found.end) : '';
  };
  /** Its own classes and those of its direct children, as its icon: not a status deeper in it. */
  const classes = (element: Element): string =>
    [
      attribute(element, 'class'),
      attribute(element, 'iconClass'),
      ...element.fragment.nodes
        .filter(
          (child): child is Element =>
            child.type === 'Component' || child.type === 'RegularElement',
        )
        .map(child => attribute(child, 'class')),
    ].join(' ');
  const isDestructive = (element: Element): boolean =>
    attribute(element, 'variant').includes('destructive');
  return { at, source, elements, classes, isDestructive };
};

type Markup = ReturnType<typeof readMarkup>;

const files = walkDir(SRC).map(path =>
  readMarkup(path.slice(SRC.length + 1).replaceAll('\\', '/'), readFileSync(path, 'utf8')),
);

const within = ({ elements }: Markup, parent: Element): Element[] =>
  elements.filter(element => element.start > parent.start && element.end < parent.end);

/** The menus whose destructive items are not at the end, after a separator. */
const misplacedIn = (file: Markup): string[] =>
  file.elements
    .filter(element => MENUS.has(element.name))
    .flatMap(menu => {
      const parts = within(file, menu)
        .filter(
          element =>
            element.name === 'DropdownMenuItem' || element.name === 'DropdownMenuSeparator',
        )
        .map(element => ({
          separator: element.name === 'DropdownMenuSeparator',
          destructive: file.isDestructive(element),
        }));
      const first = parts.findIndex(part => !part.separator && part.destructive);
      if (first === -1) return [];
      const after = parts.slice(first);
      const before = parts.slice(0, first);
      const lastPlain = before.map(part => part.separator).lastIndexOf(false);
      const separated = lastPlain === -1 || before.slice(lastPlain).some(part => part.separator);
      const last = after.every(part => part.separator || part.destructive);
      return separated && last ? [] : [`${file.at}: menu at ${menu.start}`];
    });

/** The destructive buttons beside the menu of a row. */
const rowButtonsIn = (file: Markup): string[] =>
  file.elements
    .filter(element => element.name === 'RowActions')
    .flatMap(row =>
      within(file, row)
        .filter(element => BUTTONS.has(element.name) && file.isDestructive(element))
        .map(element => `${file.at}: <${element.name}> at ${element.start}`),
    );

const actions: Action[] = files.flatMap(({ at, source, elements, classes, isDestructive }) =>
  elements
    .filter(element => ACTIONS.has(element.name))
    .map(element => {
      const markup = source.slice(element.start, element.end);
      return {
        at,
        name: element.name,
        keys: [...markup.matchAll(LABEL_KEY)].map(([, key]) => key),
        destructive: isDestructive(element),
        handMade: HAND_MADE.test(classes(element)),
      };
    }),
);

const describeAction = (action: Action) =>
  `${action.at}: <${action.name}> ${action.keys.join(', ')}`;

describe('a destructive action', () => {
  it('is searched in every component, the menu of the members table included', () => {
    expect(
      actions.some(
        action =>
          action.at.endsWith('MembersTable/MemberRow.svelte') &&
          action.keys.includes('removeFromWorkspace'),
      ),
    ).toBe(true);
  });

  it('uses a destructive variant when its label deletes, removes, revokes or disables', () => {
    const plain = actions
      .filter(
        action =>
          !action.destructive &&
          action.keys.some(key => DESTRUCTIVE_KEY.test(key) && !(key in NOT_DESTRUCTIVE)),
      )
      .map(describeAction);

    expect(plain, 'add `variant="destructive"` (or `ghost-destructive` on a Button)').toEqual([]);
  });

  it('gets its red from the variant, never from a class', () => {
    const handMade = actions.filter(action => action.handMade).map(describeAction);

    expect(handMade, 'remove the class and use the destructive variant').toEqual([]);
  });

  it('comes last in a menu, after a separator', () => {
    const misplaced = files.flatMap(misplacedIn);

    expect(
      misplaced,
      'put the destructive items at the end, after a DropdownMenuSeparator',
    ).toEqual([]);
  });

  it('is read in the menu of RowActions as in a DropdownMenuContent', () => {
    const row = (items: string) => readMarkup('row', `<RowActions name="a">${items}</RowActions>`);
    const remove = '<DropdownMenuItem variant="destructive">Delete</DropdownMenuItem>';
    const edit = '<DropdownMenuItem>Edit</DropdownMenuItem>';

    expect(misplacedIn(row(`${remove}<DropdownMenuSeparator />${edit}`))).toHaveLength(1);
    expect(misplacedIn(row(`${edit}${remove}`))).toHaveLength(1);
    expect(misplacedIn(row(`${edit}<DropdownMenuSeparator />${remove}`))).toEqual([]);
  });

  it('is an item of the menu of a row, never a button beside the menu', () => {
    const button = '<IconButton icon={X} tooltip="Delete" variant="destructive" />';
    const row = `<RowActions name="a">{#snippet primary()}${button}{/snippet}</RowActions>`;
    expect(rowButtonsIn(readMarkup('row', row))).toHaveLength(1);

    expect(
      files.flatMap(rowButtonsIn),
      'use `DropdownMenuItem variant="destructive"` in the menu of RowActions',
    ).toEqual([]);
  });

  it('keeps no stale exception', () => {
    const labels = new Set(actions.flatMap(action => action.keys));
    const stale = Object.keys(NOT_DESTRUCTIVE).filter(key => !labels.has(key));

    expect(stale).toEqual([]);
  });
});
