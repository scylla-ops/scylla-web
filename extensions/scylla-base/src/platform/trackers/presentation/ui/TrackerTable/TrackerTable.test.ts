import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/svelte';
import { msg } from '@lingui/core/macro';
import { i18n } from '@lingui/core';
import { withLocale } from '@test/i18n.ts';
import { render } from '@test/render.ts';
import type { Tracker } from '../../../domain/structs/tracker.struct.ts';
import { messages } from '../../../locales/fr/messages.ts';
import { trackersMessages } from '../../messages/trackers.messages.ts';
import TrackerTable from './TrackerTable.svelte';

const facts = {
  type: 'cookie',
  provider: 'Scylla',
  owner: 'site/visitor.ts',
  purpose: msg`Counts the visits.`,
  lifetime: msg`13 months`,
} as const;

const trackers: Tracker[] = [
  { ...facts, name: 'session', exempt: true },
  { ...facts, name: 'analytics', exempt: false, consent: 'analytics' },
  { ...facts, name: 'visitor', exempt: false, consentGivenOn: 'www.example.com' },
];

describe('TrackerTable', () => {
  it('tells the status of each tracker, with the site of a consent given elsewhere', () => {
    render(TrackerTable, { trackers });

    expect(screen.getByRole('row', { name: /^session/ })).toHaveTextContent('Strictly necessary');
    expect(screen.getByRole('row', { name: /^analytics/ })).toHaveTextContent('Needs consent');
    const visitor = screen.getByRole('row', { name: /^visitor/ });
    expect(visitor).toHaveTextContent('Accepted on www.example.com');
    expect(visitor).not.toHaveTextContent('Strictly necessary');
  });
});

describe('the status of a tracker in French', () => {
  withLocale('fr', messages);

  it('names the site of the consent', () => {
    expect(i18n._(trackersMessages.acceptedOn('www.example.com'))).toBe(
      'Accepté sur www.example.com',
    );
  });
});
