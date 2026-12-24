import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import { queryTooltip, render } from '@test/render.ts';
import HintHost from './HintHost.svelte';

const page = document.createElement('div');

/** jsdom lays out nothing: fake the widths of a text that has no room. */
const cut = (selector: string) => {
  const box = one(selector);
  Object.defineProperty(box, 'scrollWidth', { configurable: true, value: 200 });
  Object.defineProperty(box, 'clientWidth', { configurable: true, value: 100 });
};
const one = (selector: string): HTMLElement => page.querySelector<HTMLElement>(selector)!;

const pointer = (type: string, target: Element | Window, init: PointerEventInit = {}) =>
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, ...init }));
const wait = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  await tick();
};
const hover = async (selector: string, ms = 300) => {
  pointer('pointerover', one(selector), { pointerType: 'mouse' });
  await wait(ms);
};
const press = (key: string, target: Element = document.body) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
};
const focus = async (selector: string) => {
  const element = one(selector);
  const matches = element.matches.bind(element);
  vi.spyOn(element, 'matches').mockImplementation(s => s === ':focus-visible' || matches(s));
  element.focus();
  await wait(0);
};
const shown = (): string | null =>
  queryTooltip()?.getAttribute('data-state') === 'closed'
    ? null
    : (queryTooltip()?.textContent?.trim() ?? null);

const show = (html: string) => {
  page.innerHTML = html;
  render(HintHost);
};

beforeEach(() => {
  vi.useFakeTimers();
  document.body.append(page);
});

afterEach(() => {
  page.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a hint', () => {
  it('shows what an icon means, after a short rest of the pointer', async () => {
    show('<span id="a" data-hint="Branch"><svg></svg></span>');

    await hover('svg', 299);
    expect(shown()).toBeNull();

    await wait(1);
    expect(shown()).toBe('Branch');
  });

  it('repeats a visible text only when it is cut', async () => {
    show('<p id="a" class="truncate" data-hint="deploy-production">deploy-production</p>');

    await hover('#a');
    expect(shown()).toBeNull();

    pointer('pointerout', one('#a'));
    cut('#a');
    await hover('#a');
    expect(shown()).toBe('deploy-production');
  });

  it('gives a cut name whole before the hint that says something else', async () => {
    show('<a id="a" class="truncate" data-hint="Open the job">deploy-production</a>');
    cut('#a');

    await hover('#a');

    expect(shown()).toBe('deploy-production\nOpen the job');
  });

  it('finds the cut in a part of the element, and in the box around it', async () => {
    show(
      '<div id="a" data-hint="api-build"><b class="truncate">api-build</b></div>' +
        '<p id="box" class="truncate"><span id="b" data-hint="docs">docs</span></p>',
    );
    cut('b');
    cut('#box');

    await hover('#a');
    expect(shown()).toBe('api-build');

    await hover('#b');
    expect(shown()).toBe('docs');
  });

  it('is the text itself with an empty attribute', async () => {
    show('<span id="a" class="truncate" data-hint="">Waits for a runner</span>');
    cut('#a');

    await hover('#a');

    expect(shown()).toBe('Waits for a runner');
  });

  it('counts a text for a screen reader only as not visible', async () => {
    show('<span id="a" data-hint="Offline"><i class="sr-only">Offline</i></span>');

    await hover('#a');

    expect(shown()).toBe('Offline');
  });

  it.each([
    ['a scroll', () => window.dispatchEvent(new Event('scroll'))],
    ['a press', () => pointer('pointerdown', one('#a'))],
    ['the pointer that leaves', () => pointer('pointerover', page, { pointerType: 'mouse' })],
  ])('closes at once after %s', async (_name, act) => {
    show('<span id="a" data-hint="Branch"></span>');
    await hover('#a');

    act();
    await wait(0);

    expect(shown()).toBeNull();
  });

  const BOXES = '<div id="log"></div><div id="list"><span id="a" data-hint="Branch"></span></div>';

  it('stays, and still comes, while another box scrolls: the log of a job that runs', async () => {
    show(BOXES);
    await hover('#a', 200);
    one('#log').dispatchEvent(new Event('scroll'));
    await wait(100);
    expect(shown()).toBe('Branch');

    one('#log').dispatchEvent(new Event('scroll'));
    await wait(0);
    expect(shown()).toBe('Branch');
  });

  it('goes, or does not come, when the box that holds it scrolls', async () => {
    show(BOXES);
    await hover('#a', 200);
    one('#list').dispatchEvent(new Event('scroll'));
    await wait(300);
    expect(shown()).toBeNull();

    pointer('pointerover', page, { pointerType: 'mouse' });
    await hover('#a');
    one('#list').dispatchEvent(new Event('scroll'));
    await wait(0);
    expect(shown()).toBeNull();
  });

  it('does not come for an element that left the page during the wait', async () => {
    show(BOXES);
    await hover('#a', 200);
    one('#a').remove();
    await wait(300);

    expect(shown()).toBeNull();
  });

  it('closes on Escape, and the dialog under it does not see this key', async () => {
    const onKey = vi.fn();
    document.addEventListener('keydown', onKey);
    show('<span id="a" data-hint="Branch"></span>');
    await hover('#a');

    press('Escape');
    await wait(0);
    expect(shown()).toBeNull();
    expect(onKey).not.toHaveBeenCalled();

    press('Escape');
    expect(onKey).toHaveBeenCalledTimes(1);
    document.removeEventListener('keydown', onKey);
  });

  it.each([
    ['an item of a menu', '<div role="menu"><span id="a" data-hint="Photo"></span></div>'],
    ['a button with its menu open', '<button id="a" data-hint="More" aria-haspopup="menu" aria-expanded="true"></button>'],
  ])('leaves Escape to the layer, on %s', async (_, html) => {
    const onKey = vi.fn();
    document.addEventListener('keydown', onKey);
    show(html);
    await hover('#a');
    expect(shown()).not.toBeNull();

    press('Escape');
    await wait(0);

    expect(shown()).toBeNull();
    expect(onKey).toHaveBeenCalledTimes(1);
    document.removeEventListener('keydown', onKey);
  });

  it('goes away with its element, and follows its text', async () => {
    show('<span id="a" data-hint="Stop"></span>');
    await hover('#a');

    one('#a').dataset.hint = 'Start';
    await wait(0);
    expect(shown()).toBe('Start');

    one('#a').remove();
    await wait(0);
    expect(shown()).toBeNull();
  });

  it('leaves its place to the tooltip of a control inside the element', async () => {
    show('<div id="a" data-hint="The row"><button data-slot="tooltip-trigger">x</button></div>');

    await hover('button');

    expect(shown()).toBeNull();
  });
});

describe('a hint for the keyboard', () => {
  it('shows on the focused element, and describes it to a screen reader', async () => {
    show('<button id="a" aria-label="Undo" data-hint="Undo the last change"></button>');

    await focus('#a');

    expect(shown()).toBe('Undo the last change');
    expect(one('#a')).toHaveAttribute('aria-describedby', queryTooltip()?.id);

    one('#a').blur();
    await wait(0);
    expect(shown()).toBeNull();
    expect(one('#a')).not.toHaveAttribute('aria-describedby');
  });

  it('shows the hint of the row around the focus, not the one of the list', async () => {
    show(
      '<div data-hint="The list"><ul><li data-hint="Needs a runner"><button id="a">Run</button></li>' +
        '<li><button id="b">Run</button></li></ul></div>',
    );

    await focus('#a');
    expect(shown()).toBe('Needs a runner');

    await focus('#b');
    expect(shown()).toBeNull();
  });

  it('shows the first cut text inside the focused element', async () => {
    show(
      '<a id="a" href="/x"><b data-hint="main">main</b><i data-hint="deploy-all">deploy-all</i></a>',
    );
    cut('i');

    await focus('#a');

    expect(shown()).toBe('deploy-all');
  });

  it('stays closed on a focus that the pointer gives', async () => {
    show('<button id="a" data-hint="Undo"></button>');
    vi.spyOn(one('#a'), 'matches').mockReturnValue(false);

    one('#a').focus();
    await wait(0);

    expect(shown()).toBeNull();
  });
});

describe('a hint for a finger', () => {
  const tap = async (selector: string, ms = 60) => {
    pointer('pointerover', one(selector), { pointerType: 'touch' });
    pointer('pointerdown', one(selector), { pointerType: 'touch' });
    await wait(ms);
    pointer('pointerup', one(selector), { pointerType: 'touch' });
    pointer('pointerout', one(selector), { pointerType: 'touch' });
    await wait(0);
  };

  it('opens with a tap, and closes with the next one', async () => {
    show('<span id="a" data-hint="Branch"></span>');

    await tap('#a');
    expect(shown()).toBe('Branch');

    await tap('#a');
    expect(shown()).toBeNull();
  });

  it('leaves a tap on a link to the link, and a long press to the menu', async () => {
    show('<a href="/x"><span id="a" data-hint="Branch"></span></a><span id="b" data-hint="Tag"></span>');

    await tap('#a');
    expect(shown()).toBeNull();

    await tap('#b', 700);
    expect(shown()).toBeNull();
  });
});
