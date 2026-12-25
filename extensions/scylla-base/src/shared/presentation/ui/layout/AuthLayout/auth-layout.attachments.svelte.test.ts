import { flushSync } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { holdColumnTop } from './auth-layout.attachments.svelte.ts';

/** jsdom has no layout: the test says where the parts are. */
const boxAt = (element: Element, top: number, height: number) => {
  element.getBoundingClientRect = () => new DOMRect(0, top, 100, height);
};

let destroy: () => void = () => undefined;
const width = window.innerWidth;

const resizeTo = (next: number) => {
  window.innerWidth = next;
  window.dispatchEvent(new Event('resize'));
};

/** A column at 20 px, whose first part has no box and whose second one is at 200 px. */
const mount = () => {
  const column = document.createElement('div');
  const hidden = document.createElement('img');
  const logo = document.createElement('img');
  column.append(hidden, logo);
  boxAt(column, 20, 700);
  boxAt(hidden, 0, 0);
  boxAt(logo, 200, 40);
  let held = $state(false);
  destroy = $effect.root(() => {
    $effect(() => holdColumnTop(() => held)(column));
  });
  flushSync();
  const hold = (next: boolean) => {
    held = next;
    flushSync();
  };
  return { column, logo, hold };
};

afterEach(() => {
  destroy();
  window.innerWidth = width;
});

describe('holdColumnTop', () => {
  it('leaves the column centered until it is held', () => {
    const { column } = mount();

    expect(column.style.cssText).toBe('');
  });

  it('keeps the distance from the column to its first visible part', () => {
    const { column, hold } = mount();

    hold(true);

    expect(column.style.paddingTop).toBe('180px');
    expect(column.style.justifyContent).toBe('flex-start');
  });

  it('measures again at a new width of the window, not at a new height', () => {
    const { column, logo, hold } = mount();
    hold(true);
    boxAt(logo, 120, 40);

    resizeTo(width);
    expect(column.style.paddingTop).toBe('180px');

    resizeTo(width / 2);
    expect(column.style.paddingTop).toBe('100px');
  });

  it('centers the column again when it is no longer held', () => {
    const { column, hold } = mount();
    hold(true);

    hold(false);

    expect(column.style.paddingTop).toBe('');
    expect(column.style.justifyContent).toBe('');
  });
});
