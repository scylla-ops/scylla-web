// @vitest-environment node
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { i18n } from '@lingui/core';
import {
  calculateDuration,
  calculateExecutionDuration,
  formatDuration,
  getRelativeTime,
  formatDate,
  formatDateTime,
  formatDay,
  formatTime,
  formatUtcDay,
  formatCoarseDuration,
  formatUpcomingTime,
  NO_VALUE,
} from '../date-utils';
import { messages as french } from '@shared/locales/fr/messages.ts';

/** A no-break space reads as a space here. */
const spaced = (text: string): string => text.replace(/\s/gu, ' ');

describe('calculateDuration', () => {
  it('returns the elapsed seconds between two ISO timestamps', () => {
    expect(calculateDuration('2026-01-01T00:00:00.000Z', '2026-01-01T00:01:30.000Z')).toBe(90);
  });

  it('returns 0 for identical timestamps', () => {
    expect(calculateDuration('2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')).toBe(0);
  });
});

describe('calculateExecutionDuration', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns null while the node has not started yet', () => {
    expect(calculateExecutionDuration(undefined, undefined)).toBeNull();
  });

  it('counts up to now while running (no finishedAt)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:05:00.000Z'));
    expect(calculateExecutionDuration('2026-01-01T00:00:00.000Z')).toBe(300);
  });

  it('uses finishedAt once the node is done', () => {
    expect(calculateExecutionDuration('2026-01-01T00:00:00.000Z', '2026-01-01T00:00:45.000Z')).toBe(
      45,
    );
  });

  it('never goes negative if the clock is off (finishedAt before startedAt)', () => {
    expect(calculateExecutionDuration('2026-01-01T00:00:45.000Z', '2026-01-01T00:00:00.000Z')).toBe(
      0,
    );
  });
});

describe('formatDuration', () => {
  it.each([
    [0, '0 s'],
    [45, '45 s'],
    [59.9, '59 s'],
    [60, '1 min'],
    [72, '1 min 12 s'],
    [3600, '1 h'],
    [3661, '1 h 1 min'],
    [8100, '2 h 15 min'],
    [2 * 86_400, '2 d'],
    [2 * 86_400 + 90, '2 d'],
    [466 * 3600 + 44 * 60, '19 d 10 h'],
  ])('gives two units at most, and no second unit of 0: %s s', (seconds, text) => {
    expect(spaced(formatDuration(seconds))).toBe(text);
  });

  it('keeps the number and its unit on one line', () => {
    expect(formatDuration(72)).toBe('1\u00a0min 12\u00a0s');
  });
});

describe('getRelativeTime', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('gives the mark of no value for an unparseable date string', () => {
    expect(getRelativeTime('not-a-date')).toBe(NO_VALUE);
  });

  it('reports the current instant as "now"', () => {
    vi.useFakeTimers();
    const now = new Date('2026-01-01T00:00:00.000Z');
    vi.setSystemTime(now);
    expect(getRelativeTime(now.toISOString())).toBe('now');
  });

  it('picks the largest applicable unit: days', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-03T00:00:00.000Z'));
    expect(getRelativeTime('2026-01-01T00:00:00.000Z')).toBe('2 days ago');
  });

  it('picks the largest applicable unit: hours', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T03:00:00.000Z'));
    expect(getRelativeTime('2026-01-01T00:00:00.000Z')).toBe('3\u00a0h ago');
  });

  it('picks the largest applicable unit: minutes', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:05:00.000Z'));
    expect(getRelativeTime('2026-01-01T00:00:00.000Z')).toBe('5\u00a0min ago');
  });

  it('says "now" under a minute', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:59.000Z'));
    expect(getRelativeTime('2026-01-01T00:00:00.000Z')).toBe('now');
  });
});

describe('formatDate', () => {
  it('gives the mark of no value for undefined input', () => {
    expect(formatDate(undefined)).toBe(NO_VALUE);
  });

  it('gives the mark of no value for an unparseable string', () => {
    expect(formatDate('not-a-date')).toBe(NO_VALUE);
  });

  it('formats a valid ISO string to a non-empty, locale-formatted string', () => {
    const result = formatDate('2026-01-01T12:00:00.000Z');
    expect(result).not.toBe(NO_VALUE);
    expect(result.length).toBeGreaterThan(0);
  });
});

describe('formatDateTime', () => {
  it('gives the hour and the minutes, with no seconds', () => {
    expect(formatDateTime('2026-01-01T12:34:56')).toMatch(/12:34(?!:)/);
    expect(formatDate('2026-01-01T12:34:56')).toContain('12:34:56');
    expect(formatDateTime(undefined)).toBe(NO_VALUE);
    expect(formatDateTime('not-a-date')).toBe(NO_VALUE);
  });
});

describe('formatDay', () => {
  it('gives the mark of no value for undefined input', () => {
    expect(formatDay(undefined)).toBe(NO_VALUE);
  });

  it('gives the mark of no value for an unparseable string', () => {
    expect(formatDay('not-a-date')).toBe(NO_VALUE);
  });

  it('formats a valid ISO string to a date-only string, without the time of day', () => {
    const result = formatDay('2026-01-01T23:45:00.000Z');
    expect(result).not.toBe(NO_VALUE);
    expect(result).not.toMatch(/\d{1,2}:\d{2}/);
  });
});

describe('formatTime', () => {
  it('gives the mark of no value for undefined input', () => {
    expect(formatTime(undefined)).toBe(NO_VALUE);
  });

  it('gives the mark of no value for an unparseable string', () => {
    expect(formatTime('not-a-date')).toBe(NO_VALUE);
  });

  it('formats a valid ISO string to a non-empty time-of-day string', () => {
    const result = formatTime('2026-01-01T12:34:56.000Z');
    expect(result).not.toBe(NO_VALUE);
    expect(result.length).toBeGreaterThan(0);
  });
});

describe('formatUtcDay', () => {
  it('formats the UTC day, also where the local day is another one', () => {
    expect(formatUtcDay('2026-07-14')).toBe('Jul 14');
    expect(formatUtcDay('2026-08-01', 'month')).toBe('Aug');
    expect(formatUtcDay('2026-09-22', 'weekday')).toBe('Tue, Sep 22');
  });
});

describe('the language of the UI', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-23T10:33:00.000Z'));
    i18n.load('fr', french);
  });

  afterEach(() => {
    i18n.activate('en');
    vi.useRealTimers();
  });

  it('writes a date and a relative time in English', () => {
    expect(formatUtcDay('2026-11-23', 'weekday')).toBe('Mon, Nov 23');
    expect(getRelativeTime('2026-11-23T10:00:00.000Z')).toBe('33\u00a0min ago');
    expect(getRelativeTime('2026-11-20T10:00:00.000Z')).toBe('3 days ago');
  });

  it('writes a duration with its short units in English', () => {
    expect(formatDuration(19)).toBe('19\u00a0s');
    expect(formatDuration(72)).toBe('1\u00a0min 12\u00a0s');
    expect(formatDuration(8100)).toBe('2\u00a0h 15\u00a0min');
  });

  it('writes the seconds of a coarse duration under a minute, never a minute too early', () => {
    // The clock of the server can be some seconds ahead.
    expect(formatCoarseDuration(-2)).toBe('0\u00a0s');
    expect(formatCoarseDuration(5)).toBe('5\u00a0s');
    expect(formatCoarseDuration(59.9)).toBe('59\u00a0s');
    expect(formatCoarseDuration(60)).toBe('1\u00a0min');
  });

  it('writes a duration with spaced units in French', () => {
    i18n.activate('fr');

    expect(spaced(formatDuration(19))).toBe('19 s');
    expect(spaced(formatDuration(72))).toBe('1 min 12 s');
    expect(spaced(formatDuration(8100))).toBe('2 h 15 min');
    expect(spaced(formatDuration(466 * 3600))).toBe('19 j 10 h');
    expect(spaced(formatCoarseDuration(2 * 86_400))).toBe('2 j');
  });

  it('writes a date and a relative time in French, after a switch of the language', () => {
    expect(getRelativeTime('2026-11-23T10:00:00.000Z')).toBe('33\u00a0min ago');

    i18n.activate('fr');

    expect(spaced(formatUtcDay('2026-11-23', 'weekday'))).toBe('lun. 23 nov.');
    expect(spaced(formatDay('2026-11-23T10:00:00.000Z'))).toBe('23 nov. 2026');
    expect(spaced(getRelativeTime('2026-11-23T10:00:00.000Z'))).toBe('il y a 33 min');
    expect(spaced(getRelativeTime('2026-11-20T10:00:00.000Z'))).toBe('il y a 3 j');
  });
});

describe('getRelativeTime with a date to come', () => {
  const now = Date.parse('2026-11-23T10:00:00.000Z');
  const inSeconds = (seconds: number) =>
    spaced(getRelativeTime(new Date(now + seconds * 1000).toISOString(), now));

  afterEach(() => {
    i18n.activate('en');
  });

  it('gives the time that stays, in the largest unit, rounded toward zero', () => {
    expect(inSeconds(5 * 60 + 59)).toBe('in 5 min');
    expect(inSeconds(3 * 3600 + 3599)).toBe('in 3 h');
    expect(inSeconds(24 * 3600)).toBe('tomorrow');
    expect(inSeconds(5 * 24 * 3600)).toBe('in 5 days');
  });

  it('gives it in French', () => {
    i18n.load('fr', french);
    i18n.activate('fr');

    expect(inSeconds(3 * 3600)).toBe('dans 3 h');
    expect(inSeconds(24 * 3600)).toBe('demain');
    expect(inSeconds(5 * 24 * 3600)).toBe('dans 5 j');
  });

  it('says "now" under 60 s: the clock of the server can be some seconds ahead', () => {
    expect(inSeconds(3)).toBe('now');
    expect(inSeconds(59)).toBe('now');
    expect(inSeconds(60)).toBe('in 1 min');
    expect(inSeconds(-3)).toBe('now');
  });
});

describe('getRelativeTime with the clock of the caller', () => {
  it('measures from the given instant, not from the system clock', () => {
    const now = Date.parse('2026-01-01T00:25:00.000Z');
    expect(getRelativeTime('2026-01-01T00:00:00.000Z', now)).toBe('25\u00a0min ago');
  });
});

describe('formatCoarseDuration', () => {
  it('keeps one unit: seconds, then minutes, then hours, then days', () => {
    expect(spaced(formatCoarseDuration(20))).toBe('20 s');
    expect(spaced(formatCoarseDuration(12 * 60 + 59))).toBe('12 min');
    expect(spaced(formatCoarseDuration(3 * 3600 + 1800))).toBe('3 h');
    expect(spaced(formatCoarseDuration(2 * 86_400 + 3600))).toBe('2 d');
  });
});

describe('formatUpcomingTime', () => {
  it('gives the time only in the next 24 hours, then the day too', () => {
    const now = Date.parse('2026-01-05T12:00:00');
    expect(formatUpcomingTime('2026-01-06T03:00:00', now)).toBe('03:00 AM');
    expect(formatUpcomingTime('2026-01-08T03:00:00', now)).toBe('Thu 03:00 AM');
    expect(formatUpcomingTime('not-a-date', now)).toBe(NO_VALUE);
  });
});
