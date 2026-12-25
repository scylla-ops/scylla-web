import { describe, expect, it } from 'vitest';
import {
  consentBannerNeeded,
  purposesNeedingConsent,
  trackersNeedingConsent,
  type Tracker,
} from '../tracker.struct.ts';

const facts = {
  type: 'cookie',
  provider: 'Scylla',
  owner: 'site/visitor.ts',
  purpose: { id: 'purpose' },
  lifetime: { id: 'lifetime' },
} as const;

const elsewhere: Tracker = {
  ...facts,
  name: 'elsewhere',
  exempt: false,
  consentGivenOn: 'www.example.com',
};
const asked: Tracker = { ...facts, name: 'asked', exempt: false, consent: 'analytics' };
const exempt: Tracker = { ...facts, name: 'exempt', exempt: true };

describe('the trackers that need consent in the app', () => {
  it('leaves out a tracker that the person accepts on another site', () => {
    const trackers = [exempt, elsewhere];

    expect(trackersNeedingConsent(trackers)).toEqual([]);
    expect(purposesNeedingConsent(trackers)).toEqual([]);
    expect(consentBannerNeeded(trackers)).toBe(false);
  });

  it('keeps a tracker that the app asks for', () => {
    const trackers = [exempt, elsewhere, asked];

    expect(trackersNeedingConsent(trackers)).toEqual([asked]);
    expect(purposesNeedingConsent(trackers)).toEqual(['analytics']);
    expect(consentBannerNeeded(trackers)).toBe(true);
  });
});
