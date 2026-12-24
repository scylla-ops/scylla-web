import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepHeight } from '../keep-height.attachments.svelte.ts';

/** jsdom has no layout: the test gives the box its size, and tells the observer. */
let size: { width: number; height: number };
let count: { value: number };
let resized: () => void;
let node: HTMLElement;
let stop: () => void;

const resize = (next: Partial<typeof size>) => {
  size = { ...size, ...next };
  resized();
};

beforeEach(() => {
  size = { width: 900, height: 400 };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resized = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  node = document.createElement('div');
  node.getBoundingClientRect = () =>
    ({ ...size, height: Math.max(size.height, parseFloat(node.style.minHeight) || 0) }) as DOMRect;
  const box = $state({ value: 5 });
  count = box;
  stop = $effect.root(() => {
    $effect(() => keepHeight(() => count.value)(node) ?? undefined);
  });
  flushSync();
});

afterEach(() => {
  stop();
  vi.unstubAllGlobals();
});

describe('keepHeight', () => {
  it('keeps the height of the list when a search shows fewer rows', () => {
    resize({ height: 120 });

    expect(node.style.minHeight).toBe('400px');
  });

  it('follows a list that grows', () => {
    resize({ height: 520 });
    resize({ height: 120 });

    expect(node.style.minHeight).toBe('520px');
  });

  it('keeps no more than the height of the window', () => {
    resize({ height: 29_000 });
    resize({ height: 120 });

    expect(node.style.minHeight).toBe(`${window.innerHeight}px`);
  });

  it('measures again when the list has another number of items', () => {
    size.height = 340;
    count.value = 4;
    flushSync();

    expect(node.style.minHeight).toBe('340px');
  });

  it('measures again at another width: the rows have another height', () => {
    resize({ width: 340, height: 700 });
    resize({ width: 900, height: 400 });

    expect(node.style.minHeight).toBe('400px');
  });
});
