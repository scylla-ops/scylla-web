// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { i18n } from '@lingui/core';
import { withLocale } from '@test/i18n.ts';
import { messages } from '@base/features/apps/locales/fr/messages.ts';
import { runnerPageMessages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';

withLocale('fr', messages);

describe('the jobs at once of a runner in French', () => {
  it('agrees the slots of a runner above its limit', () => {
    expect(i18n._(runnerPageMessages.aboveLimit(3, 1))).toBe(
      'Au-dessus de la limite\u00a0: 3 jobs pour 1 emplacement',
    );
    expect(i18n._(runnerPageMessages.aboveLimit(4, 2))).toBe(
      'Au-dessus de la limite\u00a0: 4 jobs pour 2 emplacements',
    );
  });

  it('tells when the runner takes its next job', () => {
    expect(i18n._(runnerPageMessages.aboveLimitHint(1))).toBe(
      'Le runner prendra un nouveau job quand aucun ne sera en cours.',
    );
    expect(i18n._(runnerPageMessages.aboveLimitHint(2))).toBe(
      'Le runner prendra un nouveau job quand moins de 2 seront en cours.',
    );
  });
});
