import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMeasuredHeight } from '../measured-height.state.svelte.ts';

let fire: (height: number) => void;

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        fire = height => callback([{ contentRect: { height } } as ResizeObserverEntry], this);
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    },
  );
});

const nodeOf = (clientHeight: number, padding = '') => {
  const node = document.createElement('div');
  node.style.padding = padding;
  vi.spyOn(node, 'clientHeight', 'get').mockReturnValue(clientHeight);
  return node;
};

describe('createMeasuredHeight', () => {
  it('has no height before the first attach', () => {
    expect(createMeasuredHeight().height).toBeNull();
  });

  it('gives the height of the content at the first read, before the observer fires', () => {
    const measured = createMeasuredHeight();

    measured.measure(nodeOf(408, '4px 0px'));
    expect(measured.height).toBe(400);

    // The observer gives the same box: the height does not change after the first read.
    fire(400);
    expect(measured.height).toBe(400);
  });

  it('gives the whole height of a box with no padding', () => {
    const measured = createMeasuredHeight();

    measured.measure(nodeOf(400));

    expect(measured.height).toBe(400);
  });

  it('keeps the last height when the element goes away', () => {
    const measured = createMeasuredHeight();

    const detach = measured.measure(nodeOf(400));
    detach?.();

    expect(measured.height).toBe(400);
  });
});
