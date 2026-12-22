/// <reference lib="dom" />
// The measure runs in the page: it reads the DOM types.
import type { Locator, Page } from '@playwright/test';

interface MeasureOptions {
  /** A CSS selector of the root, e.g. `[role=dialog]`. By default, the whole page. */
  scope?: string;
  /**
   * Measure only the control that has the focus now, with no focus of its own and no part at
   * rest, and count a side that the clip can still scroll: the keyboard scrolled the control
   * there.
   */
  focused?: boolean;
}

/**
 * The in-page measure: each focusable control gets the focus, then each part with a border or
 * a shadow is read at rest. For each one, it walks up the ancestors that clip (an `overflow`
 * that is not `visible`, a `clip-path`, a `contain: paint`), then the viewport, and compares the
 * painted box (the box + the outer `box-shadow` + the `outline`) with the padding box of each
 * clip. An `outline: auto`, the ring of the browser, counts as 3 px at least. A side is a defect
 * when more than 0.5 px of paint is out of it. A side is not counted when the clip can still
 * scroll that way, or when the box itself is more than 6 px out (an inner clip hides it: a scroll
 * or a closed fold). At rest, the viewport cuts only a box that is out of it: the shadow of a part
 * inside the window is not compared with the window edge. With `focused`, it reads the focused
 * control only, and a side that can still scroll counts, also when the box is far out of it. The
 * page runs this function: it must stay self-contained.
 */
function measureClips(options: MeasureOptions): string[] {
  const finishAnimations = () => {
    for (const animation of document.getAnimations()) {
      const end = animation.effect?.getComputedTiming().endTime;
      if (typeof end === 'number' && Number.isFinite(end)) animation.finish();
    }
  };
  const px = (value: string) => parseFloat(value) || 0;
  const round = (value: number) => Math.round(value * 10) / 10;
  const root = options.scope ? document.querySelector(options.scope) : document.body;
  if (!root) return [`no element for ${options.scope}`];
  finishAnimations();

  const visible = (element: Element) => {
    const box = element.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) return false;
    const style = getComputedStyle(element);
    if (style.visibility === 'hidden' || style.display === 'none') return false;
    if (element.closest('[inert], [aria-hidden="true"]')) return false;
    if (style.position === 'absolute' && style.clip && style.clip !== 'auto') return false;
    for (let node: Element | null = element; node; node = node.parentElement) {
      if (getComputedStyle(node).opacity === '0') return false;
    }
    return true;
  };
  const nameOf = (element: Element) => {
    const label = element.id
      ? document.querySelector(`label[for="${CSS.escape(element.id)}"]`)?.textContent
      : undefined;
    const text = [
      element.getAttribute('aria-label'),
      label,
      element.textContent,
      element.getAttribute('placeholder'),
    ].find(value => value?.trim());
    return (text ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
  };
  const slotOf = (element: Element) =>
    element.getAttribute('data-slot') ??
    element.getAttribute('data-part') ??
    element.tagName.toLowerCase();

  type Sides = { l: number; r: number; t: number; b: number };
  type Side = keyof Sides;
  const SIDES: Side[] = ['l', 'r', 't', 'b'];
  const SIDE_NAMES: Record<Side, string> = { l: 'left', r: 'right', t: 'top', b: 'bottom' };

  // How far the shadow and the outline paint out of the box, on each side.
  const paint = (style: CSSStyleDeclaration): Sides => {
    const extent = { l: 0, r: 0, t: 0, b: 0 };
    const shadow = style.boxShadow;
    if (shadow && shadow !== 'none') {
      for (const part of shadow.split(/,(?![^(]*\))/)) {
        if (part.includes('inset')) continue;
        const color = /rgba?\([^)]*\)|oklch\([^)]*\)|oklab\([^)]*\)|color\([^)]*\)/.exec(part)?.[0];
        if (color && /rgba?\(\s*\d+,\s*\d+,\s*\d+,\s*0\s*\)|\/\s*0\s*\)/.test(color)) continue;
        const [x = 0, y = 0, blur = 0, spread = 0] = part
          .replace(
            /rgba?\([^)]*\)|oklch\([^)]*\)|oklab\([^)]*\)|color\([^)]*\)|lab\([^)]*\)|lch\([^)]*\)|#[0-9a-f]+|[a-z-]+(?=\s|$)/gi,
            ' ',
          )
          .trim()
          .split(/\s+/)
          .map(px);
        const reach = blur + spread;
        if (reach + Math.abs(x) <= 0 && reach <= 0) continue;
        extent.l = Math.max(extent.l, reach - x);
        extent.r = Math.max(extent.r, reach + x);
        extent.t = Math.max(extent.t, reach - y);
        extent.b = Math.max(extent.b, reach + y);
      }
    }
    const transparentOutline = /rgba?\([^)]*,\s*0\)/.test(style.outlineColor);
    if (style.outlineStyle !== 'none' && px(style.outlineWidth) > 0 && !transparentOutline) {
      // The browser draws its own outline (`auto`) larger than its width: 1 px paints more than
      // 2 px.
      const width = px(style.outlineWidth);
      const outline =
        (style.outlineStyle === 'auto' ? Math.max(3, width) : width) + px(style.outlineOffset);
      for (const side of SIDES) extent[side] = Math.max(extent[side], outline);
    }
    return extent;
  };

  interface Clip {
    name: string;
    box: Sides;
    x: boolean;
    y: boolean;
    can: Record<Side, boolean>;
  }
  // The boxes that clip the element, the innermost first, then the viewport.
  const clipsOf = (element: Element): Clip[] => {
    const clips: Clip[] = [];
    for (let node = element.parentElement; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      const clipsX = /hidden|clip|auto|scroll/.test(style.overflowX);
      const clipsY = /hidden|clip|auto|scroll/.test(style.overflowY);
      const clipPath = !!style.clipPath && style.clipPath !== 'none';
      const contain = /paint|strict|content/.test(style.contain);
      if (clipsX || clipsY || clipPath || contain) {
        const rect = node.getBoundingClientRect();
        const box = {
          l: rect.left + px(style.borderLeftWidth),
          r: rect.right - px(style.borderRightWidth),
          t: rect.top + px(style.borderTopWidth),
          b: rect.bottom - px(style.borderBottomWidth),
        };
        if (style.overflowX === 'clip') {
          box.l -= px(style.overflowClipMargin);
          box.r += px(style.overflowClipMargin);
        }
        if (style.overflowY === 'clip') {
          box.t -= px(style.overflowClipMargin);
          box.b += px(style.overflowClipMargin);
        }
        if (clipPath) {
          box.l = rect.left;
          box.r = rect.right;
          box.t = rect.top;
          box.b = rect.bottom;
          const inset = /inset\(([^)]*)\)/.exec(style.clipPath)?.[1];
          const values = inset
            ?.split(/\s+round\s+/)[0]
            ?.trim()
            .split(/\s+/)
            .map(value => (value.endsWith('%') ? null : px(value)));
          if (values?.every(value => value !== null)) {
            const [top = 0, right = top, bottom = top, left = right] = values;
            box.l += left;
            box.r -= right;
            box.t += top;
            box.b -= bottom;
          }
        }
        const scrollsX =
          /auto|scroll/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 1;
        const scrollsY =
          /auto|scroll/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1;
        clips.push({
          name: `${slotOf(node)} (overflow ${style.overflowX}/${style.overflowY})`,
          box,
          x: clipsX || clipPath || contain,
          y: clipsY || clipPath || contain,
          can: {
            l: scrollsX && node.scrollLeft > 0.5,
            r: scrollsX && node.scrollLeft + node.clientWidth < node.scrollWidth - 1,
            t: scrollsY && node.scrollTop > 0.5,
            b: scrollsY && node.scrollTop + node.clientHeight < node.scrollHeight - 1,
          },
        });
      }
      if (node === document.documentElement) break;
    }
    const page = document.scrollingElement ?? document.documentElement;
    clips.push({
      name: 'viewport',
      box: { l: 0, r: innerWidth, t: 0, b: innerHeight },
      x: true,
      y: true,
      can: {
        l: false,
        r: false,
        t: page.scrollTop > 0.5,
        b: page.scrollTop + innerHeight < page.scrollHeight - 1,
      },
    });
    return clips;
  };

  const check = (element: Element, mode: 'focus' | 'rest'): string[] => {
    const rect = element.getBoundingClientRect();
    const box = { l: rect.left, r: rect.right, t: rect.top, b: rect.bottom };
    const style = getComputedStyle(element);
    const extent = paint(style);
    const bordered = (['Left', 'Right', 'Top', 'Bottom'] as const).some(
      side =>
        px(style[`border${side}Width`]) > 0 &&
        style[`border${side}Style`] !== 'none' &&
        !/rgba?\([^)]*,\s*0\)$/.test(style[`border${side}Color`]),
    );
    const painted = {
      l: box.l - extent.l,
      r: box.r + extent.r,
      t: box.t - extent.t,
      b: box.b + extent.b,
    };
    const defects: string[] = [];
    const blocked = new Set<Side>();
    for (const clip of clipsOf(element)) {
      const edge = clip.box;
      const axes: [Side, Side][] = [];
      if (clip.x) axes.push(['l', 'r']);
      if (clip.y) axes.push(['t', 'b']);
      const out = { l: edge.l - box.l, r: box.r - edge.r, t: edge.t - box.t, b: box.b - edge.b };
      const touches = (side: Side) => Math.abs(box[side] - edge[side]) < 1;
      const newlyBlocked: Side[] = [];
      for (const [first, second] of axes) {
        // With `focused`, a control that is far out of a box that can still scroll to it is the
        // defect to find: the keyboard gave it the focus, and the box did not move.
        const hidden = (side: Side) => out[side] > 6 && !(options.focused && clip.can[side]);
        if (hidden(first) || hidden(second)) newlyBlocked.push(first, second);
        if (!options.focused) {
          for (const side of [first, second]) if (clip.can[side]) newlyBlocked.push(side);
        }
      }
      const sides: string[] = [];
      for (const side of axes.flat()) {
        if (blocked.has(side) || newlyBlocked.includes(side)) continue;
        // At rest, the window edge is not a container: a panel that touches it, or a floating
        // card near it (e.g. `fixed bottom-4`), lets its shadow go off screen by design.
        if (clip.name === 'viewport' && mode === 'rest' && (touches(side) || out[side] <= 0.5)) {
          continue;
        }
        const cut =
          side === 'l'
            ? edge.l - painted.l
            : side === 'r'
              ? painted.r - edge.r
              : side === 't'
                ? edge.t - painted.t
                : painted.b - edge.b;
        if (cut <= 0.5) continue;
        const boxOut = out[side] > 0.5;
        if (boxOut && !bordered && mode !== 'focus' && extent[side] === 0) continue;
        if (mode === 'rest' && !boxOut && extent[side] === 0) continue;
        const kind = boxOut ? 'edge' : mode === 'focus' ? 'ring' : 'shadow';
        sides.push(`${SIDE_NAMES[side]} ${round(cut)} px ${kind}`);
      }
      for (const side of newlyBlocked) blocked.add(side);
      if (sides.length > 0) defects.push(`${sides.join(', ')}, cut by ${clip.name}`);
    }
    return defects;
  };

  const FOCUSABLE =
    'input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"]), [role=tab], [role=switch], [role=checkbox], [role=radio], [role=menuitem], [role=option], [contenteditable=true], summary';
  const result: string[] = [];
  if (options.focused) {
    const element = document.activeElement;
    if (!element || element === document.body) return result;
    finishAnimations();
    if (!element.matches(':focus-visible')) {
      return [`focus: ${slotOf(element)} "${nameOf(element)}": no focus-visible`];
    }
    return check(element, 'focus').map(
      defect => `focus: ${slotOf(element)} "${nameOf(element)}": ${defect}`,
    );
  }
  for (const element of [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible)) {
    element.focus({ preventScroll: true, focusVisible: true });
    finishAnimations();
    if (document.activeElement !== element) continue;
    // With no `:focus-visible`, a control shows no ring: the measure would find no cut.
    if (!element.matches(':focus-visible')) {
      result.push(`focus: ${slotOf(element)} "${nameOf(element)}": no focus-visible`);
      continue;
    }
    for (const defect of check(element, 'focus')) {
      result.push(`focus: ${slotOf(element)} "${nameOf(element)}": ${defect}`);
    }
  }
  (document.activeElement as HTMLElement | null)?.blur();
  finishAnimations();
  const parts = [...root.querySelectorAll('*')].filter(element => {
    const style = getComputedStyle(element);
    const border =
      px(style.borderLeftWidth) +
      px(style.borderRightWidth) +
      px(style.borderTopWidth) +
      px(style.borderBottomWidth);
    return (style.boxShadow !== 'none' || border > 0) && visible(element);
  });
  for (const element of parts) {
    for (const defect of check(element, 'rest')) {
      result.push(`rest: ${slotOf(element)} "${nameOf(element).slice(0, 30)}": ${defect}`);
    }
  }
  return result;
}

/**
 * The rings, borders and shadows that a container cuts on the page, one line each: an empty list
 * when each one shows whole. A key press comes first, so the focus of the measure is
 * `:focus-visible`, as with the keyboard.
 */
export const clippedParts = async (page: Page, options: MeasureOptions = {}): Promise<string[]> => {
  await page.keyboard.press('Shift');
  return page.evaluate(measureClips, options);
};

/**
 * Presses each key, as a keyboard user does, and gives the cuts of the ring of the control that
 * has the focus after each key, once each. The keys scroll a control into view: a side of its
 * ring that touches the edge of the scroller counts, also when the scroller can still scroll that
 * way. `inside` is the count of keys after which the focus is in `within`: a run where the keys
 * never reach the controls to measure gives no cut, and this count shows it.
 */
export const clippedWhileKeying = async (
  page: Page,
  keys: string[],
  within: Locator,
): Promise<{ cuts: string[]; inside: number }> => {
  const cuts = new Set<string>();
  let inside = 0;
  for (const key of keys) {
    await page.keyboard.press(key);
    if (await within.evaluate(element => element.contains(document.activeElement))) inside += 1;
    for (const line of await page.evaluate(measureClips, { focused: true })) {
      cuts.add(`${key}: ${line}`);
    }
  }
  return { cuts: [...cuts], inside };
};
