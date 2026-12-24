// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { i18n } from '@lingui/core';
import { withLocale } from '@test/i18n.ts';
import { messages } from '@base/features/onboarding/locales/fr/messages.ts';
import { releaseNotesMessages as m } from '@base/features/onboarding/presentation/messages/release-notes.messages.ts';

withLocale('fr', messages);

describe('release notes messages in French', () => {
  it('agrees each count of the results line', () => {
    expect(i18n._(m.results(1, 'cron', 1, 0, 1))).toBe(
      '1 résultat pour «\u00a0cron\u00a0» dans 1 version : 0 point fort et 1 changement.',
    );
    expect(i18n._(m.results(5, 'cron', 3, 2, 3))).toBe(
      '5 résultats pour «\u00a0cron\u00a0» dans 3 versions : 2 points forts et 3 changements.',
    );
  });

  it('agrees the lines that a filter keeps with their count', () => {
    expect(i18n._(m.matchCount(1, 9))).toBe('1 changement sur 9');
    expect(i18n._(m.matchCount(4, 9))).toBe('4 changements sur 9');
    expect(i18n._(m.versionCount('0.7', 6))).toBe('Ligne 0.7 · 6 versions');
  });

  it('names the version of a copied link and of a command', () => {
    expect(i18n._(m.copyVersionLink('0.7.5'))).toBe('Copier le lien de la 0.7.5');
    expect(i18n._(m.versionCommand('0.7.5'))).toBe('Notes de version 0.7.5');
    expect(i18n._(m.jumpToValue('0.7.5 · Dernière'))).toBe('Aller à : 0.7.5 · Dernière');
  });

  it('says where the search finds nothing, in the words of the design', () => {
    expect(i18n._(m.noMoreResult('avatar'))).toBe(
      'Les autres versions ne parlent pas de «\u00a0avatar\u00a0».',
    );
    expect(i18n._(m.noResultInKind('Corrections', 'avatar'))).toBe(
      'Aucun résultat dans «\u00a0Corrections\u00a0» pour «\u00a0avatar\u00a0»',
    );
  });
});
