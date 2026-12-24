// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CANVAS_COLORS, CARD_COLORS, THEME_COLORS } from '../utils/color.ts';

const STYLES = readFileSync(fileURLToPath(new URL('../styles.css', import.meta.url)), 'utf8');

const INDEX = readFileSync(
  fileURLToPath(new URL('../../../../apps/web/index.html', import.meta.url)),
  'utf8',
);

const tokensOf = (selector: string): Record<string, string> => {
  const block = STYLES.match(new RegExp(`^${selector} \\{([^}]*)\\}`, 'm'))?.[1] ?? '';
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})\b/g)].map(([, name, hex]) => [name, hex]),
  );
};

const luminance = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5]
    .map(start => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map(channel => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

describe.each([
  ['light', ':root'],
  ['dark', '\\.dark'],
] as const)('the %s theme', (theme, selector) => {
  const tokens = tokensOf(selector);
  const surface = (name: string) => {
    const hex = tokens[name];
    if (!hex) throw new Error(`no --${name} in ${selector}`);
    return luminance(hex);
  };

  it.runIf(selector === ':root')(
    'puts the double sidebar below the page: the rail is the darkest, then the second sidebar',
    () => {
      expect(surface('rail')).toBeLessThan(surface('second-sidebar'));
      expect(surface('second-sidebar')).toBeLessThan(surface('background'));
    },
  );

  it.runIf(selector === '\\.dark')(
    'lifts the double sidebar above the page and keeps the cards above the page',
    () => {
      expect(surface('background')).toBeLessThan(surface('second-sidebar'));
      expect(surface('second-sidebar')).toBeLessThan(surface('rail'));
      expect(surface('background')).toBeLessThan(surface('card'));
    },
  );

  it('gives the theme to the parts that the browser draws, also before the stylesheet loads', () => {
    expect(STYLES).toMatch(new RegExp(`^${selector} \\{[^}]*color-scheme: ${theme};`, 'm'));
    const html = theme === 'dark' ? 'html' : 'html:not\\(\\.dark\\)';
    expect(CANVAS_COLORS[theme]).toBe(tokens.sidebar);
    expect(INDEX).toMatch(
      new RegExp(`${html} \\{\\s*background: ${tokens.sidebar};\\s*color-scheme: ${theme};`),
    );
    // The bar of a phone browser, in the first script of the page.
    expect(INDEX).toMatch(/\.content = dark \? '#\w{6}' : '#\w{6}';/);
    expect(INDEX.match(/\.content = .*/)?.[0]).toContain(tokens.sidebar);
  });

  it('gives the color code the values of its tokens: the card and the colors of a picker', () => {
    expect(CARD_COLORS[theme]).toBe(tokens.card);
    for (const [name, hex] of Object.entries(THEME_COLORS[theme])) {
      expect(hex, `--${name}`).toBe(tokens[name]);
    }
  });
});
