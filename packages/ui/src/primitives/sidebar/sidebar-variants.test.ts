// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ENTER_EASING, ENTER_MS } from '../../motion/enter.ts';
import {
  RAIL_LABEL_EXIT_MS,
  RAIL_LABEL_FIRST_DELAY_MS,
  RAIL_LABEL_MAX_STEP,
  RAIL_LABEL_SHIFT_PX,
  RAIL_LABEL_STAGGER_MS,
  SIDEBAR_FADE,
} from './sidebar-variants.ts';

const classes = SIDEBAR_FADE.split(' ');
const HIDDEN = 'group-data-[collapsible=icon]:';
const OPEN = 'group-data-[state=expanded]:';
/** A Tailwind spacing step is 4 px. */
const SPACING_PX = 4;

describe('SIDEBAR_FADE', () => {
  it('fades and slides the label out of the closed rail, and only there', () => {
    expect(classes).toContain(`${HIDDEN}opacity-0`);
    expect(classes).toContain(`${HIDDEN}-translate-x-${RAIL_LABEL_SHIFT_PX / SPACING_PX}`);
    // A part out of a rail group (the sheet of a phone, a badge of the second sidebar) stays.
    const hiding = classes.filter(name => /^-?(opacity|translate)-/.test(name.split(':').at(-1)!));
    expect(hiding).toHaveLength(2);
    for (const name of hiding) {
      expect(name.startsWith(HIDDEN)).toBe(true);
    }
  });

  it('moves only the opacity and the translate, never the layout', () => {
    expect(classes).toContain('transition-[opacity,translate]');
    expect(SIDEBAR_FADE).not.toMatch(/transition-(all|\[width|\[height)|(^|\s)transition(\s|$)/);
  });

  it('closes all the labels together, with no delay', () => {
    expect(classes).toContain(`duration-[${RAIL_LABEL_EXIT_MS}ms]`);
    expect(classes).toContain('ease-out');
    const delays = classes.filter(name => name.includes('delay-'));
    expect(delays).toHaveLength(1);
    expect(delays[0]?.startsWith(OPEN)).toBe(true);
  });

  it('opens each label with the enter motion, after the delay of its step', () => {
    expect(classes).toContain(`${OPEN}duration-${ENTER_MS}`);
    expect(classes).toContain(`${OPEN}ease-[${ENTER_EASING.replaceAll(' ', '')}]`);
    expect(classes).toContain(
      `${OPEN}delay-[calc(${RAIL_LABEL_FIRST_DELAY_MS}ms_+_${RAIL_LABEL_STAGGER_MS}ms_*_min(var(--rail-step,0),${RAIL_LABEL_MAX_STEP}))]`,
    );
  });

  it('ends the opening of the last label at 370 ms, also on a long rail', () => {
    const lastEnd = RAIL_LABEL_FIRST_DELAY_MS + RAIL_LABEL_STAGGER_MS * RAIL_LABEL_MAX_STEP + ENTER_MS;

    expect(lastEnd).toBe(370);
  });

  it('removes the transition with reduced motion', () => {
    expect(classes).toContain('motion-reduce:transition-none');
  });
});
