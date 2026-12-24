// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const WORKSPACE = join(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const PRESETS = 'packages/ui/src/motion/';
const SHELL = 'packages/core/src/shell/';

/** The files that keep a transition of Svelte, each with its reason. */
const OWN_TRANSITION: Record<string, string> = {
  [`${SHELL}AppSidebar/NavMain.svelte`]: 'the rows fold with the time of the sidebar',
  [`${SHELL}AppSidebar/Rail.svelte`]: 'one fade with the second sidebar and the crumbs',
  [`${SHELL}AppSidebar/SecondSidebar.svelte`]: 'one fade with the rail and the crumbs',
  [`${SHELL}TopBar/ShellBreadcrumbs.svelte`]: 'one fade with the rail and the second sidebar',
  'extensions/scylla-base/src/features/login/presentation/ui/ArrivalOverlay/ArrivalOverlay.svelte':
    'the fade has the time of the phase of the arrival',
};

/** An import of a value: `import type { … }` and `{ type … }` alone start no motion. */
const importsTransition = (source: string): boolean =>
  [...source.matchAll(/import\s+(type\s+)?\{([^}]*)\}\s+from\s+'svelte\/(?:transition|animate)'/g)]
    .filter(([, type]) => !type)
    .some(([, , names]) => names.split(',').some(name => /^\s*(?!type\s)\w/.test(name)));

const sources = ['apps', 'packages', 'sdks', 'extensions'].flatMap(dir =>
  readdirSync(join(WORKSPACE, dir), { recursive: true, encoding: 'utf8' })
    .map(path => `${dir}/${path.replaceAll('\\', '/')}`)
    .filter(path => /\.(svelte|ts)$/.test(path) && !/node_modules|\/dist\/|\.test\.ts$/.test(path)),
);
const read = (path: string) => readFileSync(join(WORKSPACE, path), 'utf8');
const users = sources.filter(path => importsTransition(read(path)));

describe('the motion of the app', () => {
  it('comes from the presets of `motion/`: a file does not make its own transition', () => {
    expect(users.some(path => path.startsWith(PRESETS))).toBe(true);

    const own = users.filter(path => !path.startsWith(PRESETS) && !(path in OWN_TRANSITION));

    expect(own, 'use a preset of `@scylla/ui`: see the table in packages/ui/AGENTS.md').toEqual([]);
  });

  it('has no exception that a file does not use', () => {
    expect(Object.keys(OWN_TRANSITION).filter(path => !users.includes(path))).toEqual([]);
  });

  it.each(Object.keys(OWN_TRANSITION))('is instant with reduced motion in %s', path => {
    expect(read(path)).toMatch(/\b(?:prefersReducedMotion|motionDuration)\(/);
  });
});
