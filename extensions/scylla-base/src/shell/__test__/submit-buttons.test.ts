// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parse, type AST } from 'svelte/compiler';

/**
 * Reads the markup of each component: no type tells it. The submit button of a form is always
 * active, and the form shows what is wrong. `SubmitButton` is the only submit button, the browser
 * checks nothing (`novalidate`), and `blocked` is for a missing right, never for a value.
 */

const WORKSPACE = join(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const ROOTS = ['extensions', 'packages'];
const SUBMIT_BUTTON = 'packages/ui/src/controls/SubmitButton/SubmitButton.svelte';
/** A test harness is not a form of the app. */
const NOT_THE_APP = /node_modules|\/dist\/|\.fixture\.svelte$|\.stories\.svelte$/;
const ON_A_VALUE = /valid|canSubmit|trim\(\)|length/i;

type Element = AST.Component | AST.RegularElement;

interface Found {
  path: string;
  name: string;
  /** The text of each attribute, by name. */
  attributes: Map<string, string>;
}

const elementsOf = (path: string, source: string): Found[] => {
  const found: Found[] = [];
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (typeof node !== 'object' || node === null) return;
    const { type } = node as { type?: string };
    if (type === 'RegularElement' || type === 'Component') {
      const element = node as Element;
      const attributes = element.attributes.flatMap(attribute =>
        attribute.type === 'Attribute'
          ? [[attribute.name, source.slice(attribute.start, attribute.end)] as const]
          : [],
      );
      found.push({ path, name: element.name, attributes: new Map(attributes) });
    }
    Object.values(node).forEach(visit);
  };
  visit(parse(source, { modern: true, filename: path }).fragment);
  return found;
};

const elements = ROOTS.flatMap(root =>
  readdirSync(join(WORKSPACE, root), { recursive: true, encoding: 'utf8' })
    .map(path => `${root}/${path.replaceAll('\\', '/')}`)
    .filter(path => path.endsWith('.svelte') && !NOT_THE_APP.test(path)),
).flatMap(path => {
  const source = readFileSync(join(WORKSPACE, path), 'utf8');
  return /type="submit"|<form|<SubmitButton/.test(source) ? elementsOf(path, source) : [];
});

const at = ({ path, name }: Found) => `${path}: <${name}>`;

describe('the submit button of a form', () => {
  it('is searched in the forms of the app and of the shared parts', () => {
    const forms = elements.filter(({ name }) => name === 'form').map(({ path }) => path);

    expect(forms.join('\n')).toContain('TriggerForm.svelte');
    expect(forms.join('\n')).toContain('packages/ui/src/forms/ScyllaForm/ScyllaForm.svelte');
  });

  it('is a `SubmitButton`', () => {
    const others = elements
      .filter(({ path, attributes }) => {
        return path !== SUBMIT_BUTTON && attributes.get('type') === 'type="submit"';
      })
      .map(at);

    expect(others, 'use `SubmitButton`: it is off only while its call runs').toEqual([]);
  });

  it('stands in a form that the browser does not check', () => {
    const checked = elements
      .filter(({ name, attributes }) => {
        return name === 'form' && attributes.has('onsubmit') && !attributes.has('novalidate');
      })
      .map(at);

    expect(checked, 'add `novalidate`, and show the wrong fields on submit').toEqual([]);
  });

  it('is never off for a value', () => {
    const buttons = elements.filter(({ name }) => name === 'SubmitButton');
    const blocked = buttons.filter(({ attributes }) => {
      return ON_A_VALUE.test(attributes.get('blocked') ?? '') || attributes.has('disabled');
    });

    expect(buttons.length).toBeGreaterThan(20);
    expect(blocked.map(at), 'check the value on submit, with `createFieldErrors`').toEqual([]);
  });
});
