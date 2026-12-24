// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MENU_COLLISION_PADDING } from '../menu-collision.ts';

const PRIMITIVES = join(dirname(fileURLToPath(import.meta.url)), '..');
/** The end of `shadow-lg` under a panel: the offset, the blur and the spread of its first shadow. */
const SHADOW_PX = 10 + 15 - 3;
/** `translate-y-1` of the lists of `Select` and `Combobox`. */
const SHIFT_PX = 4;

/** The panels that bits-ui places at a trigger. A tooltip has no shadow. */
const panels = readdirSync(PRIMITIVES, { recursive: true, encoding: 'utf8' })
  .filter(path => path.endsWith('-content.svelte'))
  .map(path => ({ path, source: readFileSync(join(PRIMITIVES, path), 'utf8') }))
  .filter(({ source }) => /--bits-floating-transform-origin/.test(source) && /shadow-/.test(source));

describe('the room between a panel and the edges of the window', () => {
  it('holds the whole shadow at the bottom', () => {
    expect(MENU_COLLISION_PADDING.bottom).toBeGreaterThanOrEqual(SHADOW_PX + SHIFT_PX);
  });

  it('is the same for each menu, list and popover', () => {
    expect(panels.length).toBeGreaterThanOrEqual(6);
    expect(
      panels
        .filter(({ source }) => !source.includes('collisionPadding = MENU_COLLISION_PADDING'))
        .map(({ path }) => path),
    ).toEqual([]);
    expect(
      panels.filter(({ source }) => !source.includes('{collisionPadding}')).map(({ path }) => path),
    ).toEqual([]);
  });
});
