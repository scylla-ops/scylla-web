import { describe, it, expect, afterEach } from 'vitest';
import { startStepAtTop } from './step-start.attachments.ts';

/** jsdom has no layout: the scroll position is a plain value that the test sets. */
const scrolledBox = (top: number) => {
  const box = document.createElement('div');
  box.dataset.slot = 'dialog-content';
  Object.defineProperty(box, 'scrollTop', { configurable: true, writable: true, value: top });
  document.body.append(box);
  return box;
};

afterEach(() => document.body.replaceChildren());

describe('startStepAtTop', () => {
  it('takes the body of the dialog back to its top when a new step comes', () => {
    const box = scrolledBox(63);
    const wrapper = document.createElement('div');
    const step = document.createElement('div');
    wrapper.append(step);
    box.append(wrapper);

    startStepAtTop(step);

    expect(box.scrollTop).toBe(0);
  });

  it('does nothing out of a dialog', () => {
    const step = document.createElement('div');
    document.body.append(step);

    expect(() => startStepAtTop(step)).not.toThrow();
  });
});
