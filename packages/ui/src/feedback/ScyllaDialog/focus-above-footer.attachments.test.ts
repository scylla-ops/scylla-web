import { afterEach, describe, it, expect, vi } from 'vitest';
import { keepFocusAboveFooter } from './focus-above-footer.attachments.ts';

/** jsdom has no layout: each element gets the vertical edges of a real dialog on a phone. */
const place = (element: HTMLElement, top: number, bottom: number) =>
  vi
    .spyOn(element, 'getBoundingClientRect')
    .mockReturnValue({ top, bottom, height: bottom - top } as DOMRect);

const element = (tag: string, attributes: Record<string, string> = {}) => {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
};

/**
 * "Delete my account" at 375 x 812: the box from 81 to 794 px, the field from 741 to 773 px, and
 * a footer of two stacked buttons from 691 px.
 */
const deleteAccountDialog = () => {
  const box = element('div', { role: 'dialog' });
  const field = element('input', { 'aria-label': 'Password' });
  const footer = element('div', { 'data-slot': 'dialog-footer' });
  const cancel = element('button');
  footer.append(cancel);
  box.append(field, footer);
  document.body.append(box);
  place(box, 81, 794);
  place(field, 741, 773);
  place(footer, 691, 795);
  return { box, field, footer, cancel };
};

describe('keepFocusAboveFooter', () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it('scrolls a focused field out from under the footer, to 8 px above it', () => {
    const { box, field } = deleteAccountDialog();
    keepFocusAboveFooter(box);

    field.focus();

    // 773 - 691 = 82 px under the footer, and 8 px of room.
    expect(box.scrollTop).toBe(90);
  });

  it('scrolls in the units of the box while the box zooms in at its opening', () => {
    const { box, field, footer } = deleteAccountDialog();
    Object.defineProperty(box, 'offsetHeight', { value: 713, configurable: true });
    // At 95 %, as at the first frame of the opening: the rects shrink, the scroll does not.
    place(box, 100, 100 + 713 * 0.95);
    place(footer, 600, 600 + 104 * 0.95);
    place(field, 600 + 50 * 0.95, 600 + 82 * 0.95);
    keepFocusAboveFooter(box);

    field.focus();

    expect(box.scrollTop).toBeCloseTo(90);
  });

  it('does not move a field that is already above the footer', () => {
    const { box, field } = deleteAccountDialog();
    place(field, 600, 632);
    keepFocusAboveFooter(box);

    field.focus();

    expect(box.scrollTop).toBe(0);
  });

  it('does not move for a control of the footer itself', () => {
    const { box, cancel } = deleteAccountDialog();
    keepFocusAboveFooter(box);

    cancel.focus();

    expect(box.scrollTop).toBe(0);
  });

  it('does not move a dialog that has no footer', () => {
    const { box, field, footer } = deleteAccountDialog();
    footer.remove();
    keepFocusAboveFooter(box);

    field.focus();

    expect(box.scrollTop).toBe(0);
  });

  it('ignores a footer behind a second screen', () => {
    const { box, field, footer } = deleteAccountDialog();
    const mainScreen = element('div', { inert: '' });
    mainScreen.append(footer);
    box.append(mainScreen);
    keepFocusAboveFooter(box);

    field.focus();

    expect(box.scrollTop).toBe(0);
  });

  it('keeps the top edge of a control that is taller than the room', () => {
    const { box, field } = deleteAccountDialog();
    place(field, 150, 773);
    keepFocusAboveFooter(box);

    field.focus();

    // 90 px would push its top edge 21 px out of the box: it stops at the top edge.
    expect(box.scrollTop).toBe(69);
  });

  it('stops when it is detached', () => {
    const { box, field } = deleteAccountDialog();
    const detach = keepFocusAboveFooter(box);

    detach();
    field.focus();

    expect(box.scrollTop).toBe(0);
  });

  describe('a focus that a pointer gives', () => {
    const fire = (target: EventTarget, type: string) =>
      target.dispatchEvent(new Event(type, { bubbles: true }));

    afterEach(() => {
      vi.useRealTimers();
    });

    it('does not move a control that a mouse press focuses', () => {
      vi.useFakeTimers();
      const { box, field } = deleteAccountDialog();
      keepFocusAboveFooter(box);

      // The browser order: pointerdown, focus on mousedown, pointerup, click.
      fire(field, 'pointerdown');
      field.focus();
      fire(field, 'pointerup');
      fire(field, 'click');
      vi.runAllTimers();

      expect(box.scrollTop).toBe(0);
    });

    it('does not move a control that a tap focuses after the pointer goes up', () => {
      vi.useFakeTimers();
      const { box, field } = deleteAccountDialog();
      keepFocusAboveFooter(box);

      // A touch: the compatibility mousedown, and thus the focus, come after pointerup.
      fire(field, 'pointerdown');
      fire(field, 'pointerup');
      field.focus();
      fire(field, 'click');
      vi.runAllTimers();

      expect(box.scrollTop).toBe(0);
    });

    it('does not move a control that a click on its label focuses', () => {
      vi.useFakeTimers();
      const { box, field } = deleteAccountDialog();
      const label = element('label');
      box.prepend(label);
      keepFocusAboveFooter(box);

      fire(label, 'pointerdown');
      fire(label, 'pointerup');
      label.addEventListener('click', () => field.focus());
      fire(label, 'click');
      vi.runAllTimers();

      expect(box.scrollTop).toBe(0);
    });

    it('scrolls again for a Tab after a press', () => {
      vi.useFakeTimers();
      const { box, field, cancel } = deleteAccountDialog();
      keepFocusAboveFooter(box);
      fire(cancel, 'pointerdown');
      cancel.focus();
      fire(cancel, 'pointerup');
      fire(cancel, 'click');
      vi.runAllTimers();

      fire(cancel, 'keydown');
      field.focus();

      expect(box.scrollTop).toBe(90);
    });

    it('scrolls again for a key while the pointer is still down', () => {
      const { box, field } = deleteAccountDialog();
      keepFocusAboveFooter(box);
      fire(box, 'pointerdown');

      fire(box, 'keydown');
      field.focus();

      expect(box.scrollTop).toBe(90);
    });

    it('scrolls again for the focus that the dialog gives after a cancelled press', () => {
      const { box, field } = deleteAccountDialog();
      keepFocusAboveFooter(box);
      fire(box, 'pointerdown');
      fire(box, 'pointercancel');

      field.focus();

      expect(box.scrollTop).toBe(90);
    });

    it('removes each listener it adds when it is detached', () => {
      const { box } = deleteAccountDialog();
      const listeners = (target: EventTarget, method: 'add' | 'remove') =>
        vi.spyOn(target, `${method}EventListener`);
      const added = [listeners(box, 'add'), listeners(document, 'add')];
      const removed = [listeners(box, 'remove'), listeners(document, 'remove')];

      keepFocusAboveFooter(box)();

      const calls = (spies: typeof added) =>
        spies.flatMap((spy, index) => spy.mock.calls.map(call => [index, ...call]));
      expect(calls(added).map(([, type]) => type)).toEqual(
        expect.arrayContaining(['focusin', 'pointerdown', 'click', 'pointercancel', 'keydown']),
      );
      expect(calls(removed)).toEqual(calls(added));
    });
  });
});
