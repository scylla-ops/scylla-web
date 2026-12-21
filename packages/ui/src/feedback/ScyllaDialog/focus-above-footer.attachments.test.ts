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

  it('scrolls up to a whole pixel, as the browser drops the fraction', () => {
    const { box, field } = deleteAccountDialog();
    place(field, 741.4, 773.4);
    keepFocusAboveFooter(box);

    field.focus();

    // 90.4 px: 90 would leave the field 7.6 px above the footer.
    expect(box.scrollTop).toBe(91);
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
    const fire = (target: EventTarget, type: string, button = 0) =>
      target.dispatchEvent(new MouseEvent(type, { bubbles: true, button }));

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

    it.each([
      ['right', 2, ['pointerup', 'auxclick', 'contextmenu']],
      ['middle', 1, ['pointerup', 'auxclick']],
    ])('does not move a control that a %s press focuses', (_name, button, after) => {
      vi.useFakeTimers();
      const { box, field } = deleteAccountDialog();
      keepFocusAboveFooter(box);

      // The order of Chrome on Windows: the focus comes on mousedown, and no click comes.
      fire(field, 'pointerdown', button);
      field.focus();
      for (const type of after) fire(field, type, button);
      vi.runAllTimers();

      expect(box.scrollTop).toBe(0);
    });

    it.each(['pointerup', 'contextmenu', 'auxclick'])(
      'scrolls again for a focus from code after the %s of a right press',
      type => {
        vi.useFakeTimers();
        const { box, field } = deleteAccountDialog();
        keepFocusAboveFooter(box);
        fire(box, 'pointerdown', 2);
        fire(box, type, 2);
        vi.runAllTimers();

        field.focus();

        expect(box.scrollTop).toBe(90);
      },
    );

    it('keeps the mark after a release of the main button, until its click', () => {
      vi.useFakeTimers();
      const { box, field } = deleteAccountDialog();
      keepFocusAboveFooter(box);
      fire(box, 'pointerdown');
      fire(box, 'pointerup');
      vi.runAllTimers();

      field.focus();

      expect(box.scrollTop).toBe(0);
    });

    it('does not move a control that gets the focus back from a list in a portal', () => {
      const { box, field } = deleteAccountDialog();
      const option = element('button');
      document.body.append(option);
      keepFocusAboveFooter(box);
      field.focus();
      // The person scrolls the body back, then picks in a select that the field opened.
      box.scrollTop = 0;

      option.focus();
      field.focus();

      expect(box.scrollTop).toBe(0);
    });

    it('scrolls a control that gets the focus again after another control of the box', () => {
      const { box, field, cancel } = deleteAccountDialog();
      keepFocusAboveFooter(box);
      field.focus();
      box.scrollTop = 0;

      cancel.focus();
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
        expect.arrayContaining([
          'focusin',
          'input',
          'pointerdown',
          'click',
          'pointercancel',
          'keydown',
        ]),
      );
      expect(calls(removed)).toEqual(calls(added));
    });
  });

  describe('the first typed character', () => {
    const type = (target: HTMLElement) =>
      target.dispatchEvent(new InputEvent('input', { bubbles: true, data: 'a' }));

    /** The field after a click on its visible part: 16 px under the footer, and not scrolled. */
    const clickedField = () => {
      const dialog = deleteAccountDialog();
      place(dialog.field, 675, 707);
      keepFocusAboveFooter(dialog.box);
      dialog.field.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
      dialog.field.focus();
      return dialog;
    };

    it('puts a text field that is partly under the footer 8 px above it', () => {
      const { box, field } = clickedField();
      expect(box.scrollTop).toBe(0);

      type(field);

      // 707 - 691 = 16 px under the footer, and 8 px of room.
      expect(box.scrollTop).toBe(24);
    });

    it('scrolls one time: the next characters type in a field that is clear', () => {
      const { box, field } = clickedField();
      type(field);
      // Where the scroll put it.
      place(field, 651, 683);

      type(field);
      type(field);

      expect(box.scrollTop).toBe(24);
    });

    it('scrolls a text area and an editable element too', () => {
      const { box, footer } = deleteAccountDialog();
      const area = element('textarea');
      const editor = element('div', { contenteditable: 'true' });
      box.insertBefore(area, footer);
      box.insertBefore(editor, footer);
      place(area, 675, 707);
      place(editor, 675, 707);
      keepFocusAboveFooter(box);

      type(area);
      expect(box.scrollTop).toBe(24);
      box.scrollTop = 0;
      type(editor);
      expect(box.scrollTop).toBe(24);
    });

    it.each(['checkbox', 'range', 'button'])('does not move for an input of the type %s', kind => {
      const { box, footer } = deleteAccountDialog();
      const control = element('input', { type: kind });
      box.insertBefore(control, footer);
      place(control, 675, 707);
      keepFocusAboveFooter(box);

      type(control);

      expect(box.scrollTop).toBe(0);
    });

    it('does not move for a select', () => {
      const { box, footer } = deleteAccountDialog();
      const select = element('select');
      box.insertBefore(select, footer);
      place(select, 675, 707);
      keepFocusAboveFooter(box);

      type(select);

      expect(box.scrollTop).toBe(0);
    });

    it('does not move for a key that types nothing', () => {
      const { box, field } = clickedField();

      field.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowLeft' }));
      field.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Shift' }));

      expect(box.scrollTop).toBe(0);
    });

    it('stops when it is detached', () => {
      const { box, field } = deleteAccountDialog();
      keepFocusAboveFooter(box)();

      type(field);

      expect(box.scrollTop).toBe(0);
    });
  });
});
