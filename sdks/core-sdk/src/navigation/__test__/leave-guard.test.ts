import { afterEach, describe, expect, it, vi } from 'vitest';
import { guardLeave, leaveDocument } from '../leave-guard.ts';

/** `true`: the browser asks before it leaves the page. */
const reloadAsks = () => {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

let stop = () => {};
afterEach(() => stop());

describe('guardLeave', () => {
  it('makes the browser ask before a reload while a page guards its leave', () => {
    expect(reloadAsks()).toBe(false);

    stop = guardLeave(() => true);
    expect(reloadAsks()).toBe(true);

    stop();
    expect(reloadAsks()).toBe(false);
  });
});

describe('leaveDocument', () => {
  it('waits for the answer to the page, then goes with no second question of the browser', () => {
    let leave = () => {};
    stop = guardLeave(next => {
      leave = next;
      return true;
    });
    const go = vi.fn(() => expect(reloadAsks()).toBe(false));

    leaveDocument(go);
    expect(go).not.toHaveBeenCalled();
    expect(reloadAsks()).toBe(true);

    leave();
    expect(go).toHaveBeenCalledOnce();
  });

  it('goes at once when the guard has nothing to keep', () => {
    stop = guardLeave(() => false);
    const go = vi.fn();

    leaveDocument(go);

    expect(go).toHaveBeenCalledOnce();
  });
});
