import { afterEach, describe, expect, it } from 'vitest';
import { i18n } from '@lingui/core';
import { sizeOf } from '../byte-size.ts';

i18n.load('fr', {});
afterEach(() => i18n.activate('en'));

describe('sizeOf', () => {
  it('counts in thousands, as the limits of the server', () => {
    expect(sizeOf(500)).toBe('0.5 kB');
    expect(sizeOf(1_500)).toBe('1.5 kB');
    expect(sizeOf(14_300_000)).toBe('14.3 MB');
    expect(sizeOf(1_000_000_000)).toBe('1 GB');
  });

  it('has the units of the language', () => {
    i18n.activate('fr');

    expect(sizeOf(14_300_000)).toMatch(/^14,3\sMo$/);
    expect(sizeOf(1_000_000_000)).toMatch(/^1\sGo$/);
  });
});
