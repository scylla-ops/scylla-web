import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENTER_MS, REFLOW_MS } from '@scylla/ui';
import { arrive, leave } from '../reorder.transition.ts';

const reduceMotion = (reduce: boolean) => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduce && query === '(prefers-reduced-motion: reduce)',
    media: query,
  }));
};

/** A cell of a grid with its box on the page. */
const cell = (left: number, top: number, width = 300) => {
  const node = document.createElement('div');
  node.getBoundingClientRect = () => new DOMRect(left, top, width, 200);
  return node;
};

const matchMedia = window.matchMedia;

beforeEach(() => {
  vi.useFakeTimers();
  reduceMotion(false);
});

afterEach(() => {
  vi.useRealTimers();
  window.matchMedia = matchMedia;
});

describe('a card that comes in a section', () => {
  it('fades in and rises when it is new in the page, as after "Show more"', () => {
    const move = arrive(cell(0, 0), { id: 'p-1' })();

    expect(move.duration).toBe(ENTER_MS);
    expect(move.css?.(0, 1)).toContain('opacity: 0');
  });

  it('slides from its place in the section that it left', () => {
    leave(cell(320, 0), { id: 'p-1' });

    const move = arrive(cell(0, 400), { id: 'p-1' })();

    expect(move.duration).toBe(REFLOW_MS);
    expect(move.css?.(0, 1)).toBe('transform: translate(320px, -400px)');
  });

  it('is there at once when it lands on its place after a drag: no fade', () => {
    leave(cell(0, 400), { id: 'p-1' });

    expect(arrive(cell(0, 400), { id: 'p-1' })().duration).toBe(0);
  });

  it('forgets the old place after the update', () => {
    leave(cell(320, 0), { id: 'p-1' });
    vi.runAllTimers();

    expect(arrive(cell(0, 0), { id: 'p-1' })().duration).toBe(ENTER_MS);
  });

  it('is instant for a person who asked for less motion', () => {
    reduceMotion(true);

    expect(arrive(cell(0, 0), { id: 'p-1' })().duration).toBe(0);
    leave(cell(320, 0), { id: 'p-2' });
    expect(arrive(cell(0, 0), { id: 'p-2' })().duration).toBe(0);
  });
});
