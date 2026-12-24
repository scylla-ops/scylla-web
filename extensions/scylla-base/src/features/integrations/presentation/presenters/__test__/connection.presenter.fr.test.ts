import { describe, expect, it } from 'vitest';
import { withLocale } from '@test/i18n.ts';
import { messages } from '@base/features/integrations/locales/fr/messages.ts';
import type { VcsConnectionEntity } from '@base/features/integrations/domain/entities/vcs-connection.entity.ts';
import { eventsLabel, eventsTitle } from '../connection.presenter.ts';

withLocale('fr', messages);

const polling = (pollIntervalSeconds: number) =>
  ({ deliveryMode: 'polling', pollIntervalSeconds }) as VcsConnectionEntity;

describe('the events of a connection that polls, in French', () => {
  it('says "chaque minute" for one minute, else the count of minutes', () => {
    expect(eventsLabel(polling(60))).toBe('Chaque minute');
    expect(eventsLabel(polling(300))).toBe('Toutes les 5\u00a0min');
    expect(eventsTitle(polling(60))).toBe('Scylla interroge les dépôts chaque minute');
    expect(eventsTitle(polling(300))).toBe('Scylla interroge les dépôts toutes les 5\u00a0min');
  });
});
