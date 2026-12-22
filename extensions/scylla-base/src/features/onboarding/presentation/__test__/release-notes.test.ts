import { afterEach, describe, expect, it } from 'vitest';
import { i18n } from '@lingui/core';
import { messages as en } from '@base/features/onboarding/locales/en/messages.ts';
import { messages as fr } from '@base/features/onboarding/locales/fr/messages.ts';
import { ANNOUNCED_VERSION, LATEST_RELEASE, RELEASE_NOTES } from '../release-notes.ts';

const note = RELEASE_NOTES.find(item => item.version === '0.8.0')!;

afterEach(() => {
  i18n.activate('en');
});

describe('the release notes of 0.8.0', () => {
  it('are the latest version, and the one that the dialog announces', () => {
    expect(LATEST_RELEASE).toBe(note);
    expect(ANNOUNCED_VERSION).toBe('0.8.0');
    expect(note.highlights.every(highlight => highlight.since === ANNOUNCED_VERSION)).toBe(true);
  });

  it.each(note.highlights.map(highlight => [highlight.id, highlight] as const))(
    'give the highlight %s a title and a description in the two languages',
    (_, { title, description }) => {
      i18n.load({ en, fr });
      for (const text of [title, description]) {
        expect(en).toHaveProperty([text.id]);
        expect(fr).toHaveProperty([text.id]);
        i18n.activate('en');
        const english = i18n._(text);
        i18n.activate('fr');
        const french = i18n._(text);

        expect(english).toBe(text.message);
        expect(french).not.toBe('');
        // A message with no translation compiles to its English source.
        expect(french).not.toBe(english);
      }
    },
  );
});
