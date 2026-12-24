import { describe, it, expect, vi, afterEach } from 'vitest';
import { afterPress, endPress } from '../after-press';

const fire = (type: string) => window.dispatchEvent(new Event(type));

describe('afterPress', () => {
  afterEach(() => {
    fire('pointerup');
    vi.useRealTimers();
  });

  it('runs at once with no press', () => {
    const run = vi.fn();
    afterPress(run);
    expect(run).toHaveBeenCalledOnce();
  });

  it('waits for the end of the press, then runs once', () => {
    vi.useFakeTimers();
    const run = vi.fn();
    fire('pointerdown');
    afterPress(run);
    expect(run).not.toHaveBeenCalled();
    fire('pointerup');
    expect(run).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(run).toHaveBeenCalledOnce();
  });

  it('runs before the end of the press when a submit asks for it, and not again after', () => {
    vi.useFakeTimers();
    const run = vi.fn();
    fire('pointerdown');
    afterPress(run);
    fire('pointerup');

    endPress();
    expect(run).toHaveBeenCalledOnce();

    vi.runAllTimers();
    expect(run).toHaveBeenCalledOnce();
  });
});
