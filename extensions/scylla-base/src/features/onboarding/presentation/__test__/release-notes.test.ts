import { afterEach, describe, expect, it } from 'vitest';
import { i18n } from '@lingui/core';
import { messages as en } from '@base/features/onboarding/locales/en/messages.ts';
import { messages as fr } from '@base/features/onboarding/locales/fr/messages.ts';
import {
  ANNOUNCED_RELEASE,
  ANNOUNCED_VERSION,
  LATEST_RELEASE,
  RELEASE_NOTES,
} from '../release-notes.ts';

const noteOf = (version: string) => RELEASE_NOTES.find(item => item.version === version)!;
const announced = noteOf('0.8.3');
const latest = noteOf('0.8.7');

afterEach(() => {
  i18n.activate('en');
});

describe('the announced release notes', () => {
  it('are the ones of 0.8.3', () => {
    expect(ANNOUNCED_VERSION).toBe('0.8.3');
    expect(announced).toBeDefined();
    expect(ANNOUNCED_RELEASE).toBe(announced);
    expect(announced.highlights.every(item => item.since === ANNOUNCED_VERSION)).toBe(true);
  });
});

describe('the release notes of 0.8.7', () => {
  it('are the latest version, a small one that does not open the dialog again', () => {
    expect(LATEST_RELEASE).toBe(latest);
    expect(latest.date).toBe('2026-12-26');
    expect(latest.major).toBeUndefined();
    expect(latest.highlights.map(item => item.id)).toEqual(['stricter-sign-in']);
    expect(latest.highlights.every(item => item.since === ANNOUNCED_VERSION)).toBe(true);
  });
});

describe('the release notes of 0.8.6', () => {
  it('keep the flag of 0.8.3', () => {
    const { highlights } = noteOf('0.8.6');

    expect(highlights.map(item => item.id)).toEqual(['sign-in-next-step']);
    expect(highlights.every(item => item.since === '0.8.3')).toBe(true);
  });
});

describe('the release notes of 0.8.5', () => {
  it('keep the flag of 0.8.3', () => {
    const { highlights } = noteOf('0.8.5');

    expect(highlights.map(item => item.id)).toEqual(['prefilled-sign-in']);
    expect(highlights.every(item => item.since === '0.8.3')).toBe(true);
  });
});

describe('the release notes of 0.8.4', () => {
  it('keep the flag of 0.8.3', () => {
    const { highlights } = noteOf('0.8.4');

    expect(highlights.map(item => item.id)).toEqual(['repositories-follow-access']);
    expect(highlights.every(item => item.since === '0.8.3')).toBe(true);
  });
});

describe('the release notes of 0.8.3', () => {
  it('are a small version of its day', () => {
    expect(announced.date).toBe('2026-12-25');
    expect(announced.major).toBeUndefined();
    expect(announced.highlights.map(item => item.id)).toEqual([
      'guided-forms',
      'add-from-anywhere',
      'dashboard-every-size',
      'phone-cards',
      'unsaved-work',
      'clear-focus',
    ]);
  });

  it('have a flag of their own: the dialog opens again for a person who saw 0.8.0', () => {
    expect(announced.highlights.every(item => item.since === '0.8.3')).toBe(true);
  });
});

describe('the release notes of 0.8.0 to 0.8.2', () => {
  it.each(['0.8.0', '0.8.1', '0.8.2'])('keep the flag of 0.8.0: %s', version => {
    expect(noteOf(version).highlights.every(item => item.since === '0.8.0')).toBe(true);
  });
});

/** Each text of the versions of 0.8, by what it is. */
const texts = ['0.8.0', '0.8.1', '0.8.2', '0.8.3', '0.8.4', '0.8.5', '0.8.6', '0.8.7']
  .map(noteOf)
  .flatMap(note => [
    [`the summary of ${note.version}`, [note.summary]] as const,
    ...note.highlights.map(
      item => [`the highlight ${item.id}`, [item.title, item.description]] as const,
    ),
    ...note.groups.flatMap(group =>
      group.changes.map(change => [`the line "${change.text.message}"`, [change.text]] as const),
    ),
  ]);

describe('the texts of 0.8', () => {
  it.each(texts)('have a French translation: %s', (_, messages) => {
    i18n.load({ en, fr });
    for (const text of messages) {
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
  });
});
