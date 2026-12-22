import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { markCut } from './cut-list.attachments.ts';

/** Runs the observer of the list, as a change of its size does. */
let resize: () => void;

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** A list whose content is 400 px high, in a box of `height()`. */
const listIn = (height: () => number) => {
  const node = document.createElement('ul');
  Object.defineProperties(node, {
    scrollHeight: { get: () => 400 },
    clientHeight: { get: height },
  });
  return node;
};

describe('markCut', () => {
  it('marks a list that its box cuts, and removes the mark when the list fits', () => {
    let height = 200;
    const node = listIn(() => height);

    const detach = markCut(node);
    expect(node).toHaveAttribute('data-cut');

    height = 400;
    resize();
    expect(node).not.toHaveAttribute('data-cut');
    detach?.();
  });

  it('does not count 1 px, the rounding of a height', () => {
    const node = listIn(() => 399);

    const detach = markCut(node);
    expect(node).not.toHaveAttribute('data-cut');
    detach?.();
  });
});
