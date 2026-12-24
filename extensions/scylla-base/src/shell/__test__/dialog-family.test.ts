// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, posix } from 'node:path';
import { parse } from 'svelte/compiler';

/**
 * Reads the markup of each component: a layout has no type. Each dialog of the app takes its
 * width from the scale of `ScyllaDialog` (`size`), never from a `max-w-` class
 * (`@scylla/ui`, "A modal"). No component of the app makes a dialog or a confirm by hand
 * (`DialogContent`, `AlertDialogContent`). In a dialog, each control that closes it carries
 * `data-dialog-dismiss`: the hold of the guided tour hides it.
 */

const WORKSPACE = join(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const ROOTS = ['extensions', 'packages/core/src', 'packages/ui/src', 'catalog/src'];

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
  data?: string;
  start: number;
  end: number;
  attributes?: Node[];
  fragment?: { nodes: Node[] };
  expression?: Node;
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

const asts = new Map(
  [...sources].map(([path, source]) => [path, parse(source, { modern: true, filename: path })]),
);

/** The words of a control that closes its dialog: the keys of their messages. */
const CLOSE_KEY = /^(?:cancel|close|done|ok|gotIt)$/;

/**
 * A dialog file: a component of the app that renders a `ScyllaDialog` or a `FormDialog`, or that
 * such a component imports by a relative path (its forms and its steps).
 */
const dialogFiles = (() => {
  const renders = [...asts]
    .filter(([path]) => path.startsWith('extensions/'))
    .filter(
      ([, ast]) =>
        componentsNamed(ast.fragment, 'ScyllaDialog').length > 0 ||
        componentsNamed(ast.fragment, 'FormDialog').length > 0,
    )
    .map(([path]) => path);
  const imported = renders.flatMap(path =>
    [...(sources.get(path) ?? '').matchAll(/from '(\.\.?\/[^']+\.svelte)'/g)].map(([, relative]) =>
      posix.normalize(posix.join(posix.dirname(path), relative)),
    ),
  );
  return new Set([...renders, ...imported].filter(path => sources.has(path)));
})();

/**
 * `file: key` for each Button that shows only `t(<messages>.<key>)` of a close word, with no mark.
 *
 * Limits: the rule does not read a label that changes with the state, as a `StableLabel` with
 * `text={t(a ? x.back : x.cancel)}` (the buttons of the token dialogs): its mark changes with the
 * state too, and the tests of the dialog hold it. It reads the files that a dialog file imports by
 * a relative path, one level deep: a form of a form is not read.
 */
const unmarked = [...dialogFiles].flatMap(path => {
  const source = sources.get(path) ?? '';
  return componentsNamed(asts.get(path)?.fragment, 'Button').flatMap(button => {
    const content = (button.fragment?.nodes ?? []).filter(
      node => !(node.type === 'Text' && !node.data?.trim()),
    );
    const [only] = content;
    if (content.length !== 1 || only.type !== 'ExpressionTag' || !only.expression) return [];
    const call = source.slice(only.expression.start, only.expression.end);
    const key = /^t\(\w+\.(\w+)\)$/.exec(call)?.[1];
    if (!key || !CLOSE_KEY.test(key)) return [];
    const marked = button.attributes?.some(attr => attr.name === 'data-dialog-dismiss');
    return marked ? [] : [`${path}: ${key}`];
  });
});

/**
 * The close controls with no mark (`file: key`), each with its reason. Empty today: the intro,
 * the skip and the finish dialogs of the tour must keep their buttons while the tour holds the
 * dialogs, and none of them shows a close word; the "Cancel" of `CommandConfirm` is in no dialog.
 */
const NO_MARK: Record<string, string> = {};

const dialogClasses = [...sources]
  .filter(([, source]) => source.includes('<ScyllaDialog'))
  .flatMap(([path, source]) => {
    const ast = asts.get(path);
    return componentsNamed(ast?.fragment, 'ScyllaDialog').map(dialog => {
      const attribute = dialog.attributes?.find(
        attr => attr.type === 'Attribute' && attr.name === 'class',
      );
      return {
        at: `${path}: <ScyllaDialog> at ${dialog.start}`,
        classes: attribute ? source.slice(attribute.start, attribute.end) : '',
      };
    });
  });

/** Each dialog of the app with a form or a text field, in its file or in one that it imports. */
const textFields =
  /<(?:Input|PasswordInput|Textarea|SearchSelect|GlobChipsInput|FormDialog|\w+Form|\w+Flow|input|textarea)\b/;
const formDialogs = [...asts]
  .filter(([path]) => path.startsWith('extensions/'))
  .flatMap(([path, ast]) => {
    const source = sources.get(path) ?? '';
    const forms = [...source.matchAll(/from '(\.\.?\/[^']+\.svelte)'/g)].map(
      ([, relative]) => sources.get(posix.normalize(posix.join(posix.dirname(path), relative))) ?? '',
    );
    if (![source, ...forms].some(text => textFields.test(text))) return [];
    return ['ScyllaDialog', 'FormDialog'].flatMap(name =>
      componentsNamed(ast.fragment, name).map(dialog => {
        const attribute = dialog.attributes?.find(attr => attr.name === 'dismissible');
        return {
          name: posix.basename(path, '.svelte'),
          dismissible: attribute ? source.slice(attribute.start, attribute.end) : 'by the dialog',
        };
      }),
    );
  });

/**
 * The dialogs with a form that say themselves how they close, each with its reason. The others
 * take the rule of `ScyllaDialog`: from the first character, only their buttons close them.
 */
const OWN_DISMISS: Record<string, string> = {
  AddAppDialog: 'its result shows a token one time',
  AddCredentialDialog: 'its result shows a token one time',
  AddWorkspaceDialog: 'the first workspace has no way back',
  ConnectGitLabDialog: 'the person copies values from another page',
  DeleteAccountDialog: 'it holds while the call runs',
  EditSecretDialog: 'it opens again with the typed value, after the warning',
  NewPersonalTokenDialog: 'its result shows a token one time',
};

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

  it('makes no dialog and no confirm by hand: ScyllaDialog, FormDialog or the shared confirm', () => {
    const offenders = [...asts]
      .filter(([path]) => path.startsWith('extensions/') || path.startsWith('packages/core/'))
      .flatMap(([path, ast]) =>
        ['DialogContent', 'AlertDialogContent'].flatMap(name =>
          componentsNamed(ast.fragment, name).map(node => `${path}: <${name}> at ${node.start}`),
        ),
      );

    expect(offenders).toEqual([]);
  });

  it('leaves the close of a dialog with a form to ScyllaDialog, which keeps the typed text', () => {
    const names = formDialogs.map(dialog => dialog.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'CreateSecretDialog',
        'AddMembersDialog',
        'EditProjectDialog',
        'AddUserDialog',
      ]),
    );
    const own = formDialogs.filter(dialog => dialog.dismissible !== 'by the dialog');
    expect([...new Set(own.map(dialog => dialog.name))].sort()).toEqual(Object.keys(OWN_DISMISS));
  });

  it('finds the dialog files and their close controls', () => {
    expect(dialogFiles.size).toBeGreaterThan(40);
  });

  it('marks each control of a dialog that closes it (Cancel, Close, Done, OK, Got it)', () => {
    expect(unmarked.filter(entry => !(entry in NO_MARK))).toEqual([]);
  });

  it('keeps no exception that is no longer needed', () => {
    expect(Object.keys(NO_MARK).filter(entry => !unmarked.includes(entry))).toEqual([]);
  });
});
