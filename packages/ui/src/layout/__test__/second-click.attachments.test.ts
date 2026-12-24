import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent } from '@testing-library/svelte';
import { ignoreSecondClick } from '../second-click.attachments.ts';

let stop: () => void;
let now = 0;

/** The page has a row and a menu button. A dialog is over them. */
beforeEach(() => {
  document.body.innerHTML = `
    <div id="row"></div>
    <button id="menu"></button>
    <div role="dialog"><button id="cancel"></button><button id="next"></button></div>
    <div role="alertdialog"><button id="other"></button></div>`;
  now = 1000;
  stop = ignoreSecondClick(document);
});

afterEach(() => {
  stop();
  document.body.innerHTML = '';
});

const part = (id: string) => document.getElementById(id)!;

const POINT = { clientX: 300, clientY: 200 };

/** One press of the mouse at a point, `held` for a time, as a browser sends it. Returns what the part received. */
const press = async (id: string, detail = 1, point = POINT, held = 0) => {
  const received: string[] = [];
  const events = ['pointerdown', 'mousedown', 'click', ...(detail === 2 ? ['dblclick'] : [])];
  for (const type of events) {
    const listener = () => received.push(type);
    part(id).addEventListener(type, listener);
    const Kind = type === 'pointerdown' ? PointerEvent : MouseEvent;
    const event = new Kind(type, { bubbles: true, cancelable: true, detail, ...point });
    if (type === 'click') now += held;
    Object.defineProperty(event, 'timeStamp', { value: now });
    await fireEvent(part(id), event);
    part(id).removeEventListener(type, listener);
  }
  return received;
};

describe('ignoreSecondClick', () => {
  it('stops the second click of a double click on Cancel, on the row under it', async () => {
    expect(await press('cancel')).toEqual(['pointerdown', 'mousedown', 'click']);
    now += 120;

    expect(await press('row', 2, { clientX: 302, clientY: 199 })).toEqual([]);
  });

  it('does not open the menu that is under the button', async () => {
    // A menu opens on `pointerdown`, before any click.
    await press('cancel');
    now += 120;

    expect(await press('menu')).toEqual([]);
  });

  it('stops the click of a second press that ends after the time of a double click', async () => {
    await press('cancel');
    now += 460;

    expect(await press('row', 1, POINT, 70)).toEqual([]);
    now += 200;
    expect(await press('row')).toContain('click');
  });

  it('lets a click of the keyboard go through after a press that was stopped', async () => {
    await press('cancel');
    now += 120;
    await press('row');

    const onclick = vi.fn();
    part('menu').addEventListener('click', onclick);
    part('menu').click();
    expect(onclick).toHaveBeenCalledOnce();
  });

  it('lets a click at another point go through at once', async () => {
    await press('cancel');
    now += 120;

    expect(await press('row', 1, { clientX: 340, clientY: 200 })).toContain('click');
  });

  it('lets a click at the same point go through after the time of a double click', async () => {
    await press('cancel');
    now += 501;

    expect(await press('row')).toContain('click');
  });

  it('stops nothing in the same dialog: a button of the next step takes the click', async () => {
    await press('cancel');
    now += 120;

    expect(await press('next', 2)).toContain('dblclick');
  });

  it('stops the second click on a dialog that opened under the pointer', async () => {
    await press('cancel');
    now += 120;

    expect(await press('other', 2)).toEqual([]);
  });

  it('touches no double click of the page, and none after a click of the keyboard', async () => {
    expect(await press('row')).toContain('click');
    expect(await press('menu', 2)).toContain('dblclick');

    await press('cancel', 0, { clientX: 0, clientY: 0 });
    expect(await press('row', 1, { clientX: 0, clientY: 0 })).toContain('click');
  });

  it('listens no more after its end', async () => {
    const removed = vi.spyOn(window, 'removeEventListener');
    await press('cancel');
    stop();

    expect(await press('row', 2)).toContain('click');
    expect(removed).toHaveBeenCalledTimes(4);
    removed.mockRestore();
  });
});
