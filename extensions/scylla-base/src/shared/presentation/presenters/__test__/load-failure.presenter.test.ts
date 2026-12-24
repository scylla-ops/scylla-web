import { afterEach, describe, expect, it, vi } from 'vitest';
import { onlineManager } from '@tanstack/query-core';
import { msg } from '@lingui/core/macro';
import { ScyllaError, type ScyllaErrorCode } from '@shared/utils/scylla-error.ts';
import {
  errorTextOf,
  isLoadFailed,
  loadFailureOf,
  oneFailureOf,
  titledLoadFailureOf,
  withoutPlaceholder,
} from '../load-failure.presenter.ts';

const FALLBACK = msg`Error loading the jobs`;

const query = (overrides: Record<string, unknown> = {}) => ({
  data: undefined as unknown,
  error: null as unknown,
  isError: false,
  isPending: true,
  isFetchedAfterMount: false,
  fetchStatus: 'fetching' as const,
  refetch: vi.fn(),
  ...overrides,
});

const failed = { error: new Error('raw text'), isError: true, isPending: false };

describe('the failure of a list that did not load', () => {
  it('is none while the first load runs', () => {
    expect(isLoadFailed(query())).toBe(false);
    expect(loadFailureOf(query(), FALLBACK)).toBeUndefined();
  });

  it('comes with no data, and stays while the new try runs', () => {
    const idle = query({ ...failed, fetchStatus: 'idle' });
    expect(isLoadFailed(idle)).toBe(true);
    expect(loadFailureOf(idle, FALLBACK)).toMatchObject({
      message: 'Error loading the jobs',
      retrying: false,
    });

    const again = query({ isFetchedAfterMount: true });
    expect(isLoadFailed(again)).toBe(true);
    expect(loadFailureOf(again, FALLBACK)).toMatchObject({ retrying: true });
  });

  it.each([
    ['a refresh that failed', { ...failed, fetchStatus: 'idle' }],
    ['a refresh that runs again after a failure', { ...failed, fetchStatus: 'fetching' }],
  ])('is none when there is data: %s', (_, state) => {
    expect(isLoadFailed(query({ data: [], ...state }))).toBe(false);
    expect(loadFailureOf(query({ data: [], ...state }), FALLBACK)).toBeUndefined();
  });

  it('gives the reason of the server, and asks again', () => {
    const error = new ScyllaError('nope', { code: 'PERMISSION_DENIED' });
    const one = query({ ...failed, error, fetchStatus: 'idle' });

    const failure = loadFailureOf(one, FALLBACK);
    failure?.onRetry?.();

    expect(failure?.message).toBe(error.userMessage());
    expect(one.refetch).toHaveBeenCalledOnce();
  });

  it('says in its title what did not load, and the reason under it', () => {
    const error = new ScyllaError('nope', { code: 'PERMISSION_DENIED' });
    const known = titledLoadFailureOf(query({ ...failed, error, fetchStatus: 'idle' }), FALLBACK);
    expect(known).toMatchObject({ title: 'Error loading the jobs', message: error.userMessage() });

    // The raw text of an unknown error never shows, and the title is not there two times.
    const unknown = titledLoadFailureOf(query({ ...failed, fetchStatus: 'idle' }), FALLBACK);
    expect(unknown?.title).toBe('Error loading the jobs');
    expect(unknown?.message).not.toMatch(/raw text|Error loading the jobs/);
    expect(titledLoadFailureOf(query({ data: [] }), FALLBACK)).toBeUndefined();
  });

  it('says that the item is not there only for the codes that mean it, with the same retry', () => {
    const absent = { message: msg`This role does not exist.`, codes: ['NOT_FOUND'] as const };
    const failure = (code: ScyllaErrorCode) => {
      const error = new ScyllaError('raw text', { code });
      const shown = loadFailureOf(
        query({ ...failed, error, fetchStatus: 'idle' }),
        FALLBACK,
        absent,
      );
      return { shown, generic: error.userMessage() };
    };

    expect(failure('NOT_FOUND').shown).toMatchObject({
      message: 'This role does not exist.',
      retrying: false,
      onRetry: expect.any(Function),
    });
    for (const code of ['UNAVAILABLE', 'PERMISSION_DENIED'] as const) {
      const { shown, generic } = failure(code);
      expect(shown?.message).toBe(generic);
    }
  });
});

describe('a list that waits for the network', () => {
  afterEach(() => onlineManager.setOnline(true));

  const paused = (overrides = {}) => query({ fetchStatus: 'paused', ...overrides });

  it.each([
    ['the first load', paused()],
    ['the new try after a failure', paused({ isFetchedAfterMount: true })],
  ])('says so for %s, with no retry: it loads by itself', (_, waiting) => {
    onlineManager.setOnline(false);

    expect(isLoadFailed(waiting)).toBe(true);
    for (const failure of [loadFailureOf(waiting, FALLBACK), titledLoadFailureOf(waiting, FALLBACK)]) {
      expect(failure).toEqual({
        title: "You're offline",
        message: "This will load as soon as you're back online.",
        offline: true,
        retrying: false,
      });
    }
  });

  it('keeps its data', () => {
    onlineManager.setOnline(false);

    expect(loadFailureOf(paused({ data: [], isPending: false }), FALLBACK)).toBeUndefined();
  });

  it('loads when the network comes back', () => {
    onlineManager.setOnline(false);
    onlineManager.setOnline(true);

    expect(loadFailureOf(query({ fetchStatus: 'fetching' }), FALLBACK)).toBeUndefined();
  });

  it('is not offline when only the hidden tab stops its retry', () => {
    expect(loadFailureOf(paused(), FALLBACK)).toBeUndefined();
  });
});

describe('one failure for several reads', () => {
  it('has the text of the first one, and tries again each one that failed', () => {
    const first = query({ ...failed, fetchStatus: 'idle' });
    const second = query({ isFetchedAfterMount: true });
    const failure = oneFailureOf([undefined, ...[first, second].map(one => loadFailureOf(one, FALLBACK))]);

    failure?.onRetry?.();

    expect(failure).toMatchObject({ message: 'Error loading the jobs', retrying: true });
    expect(first.refetch).toHaveBeenCalledOnce();
    expect(second.refetch).toHaveBeenCalledOnce();
    expect(oneFailureOf([undefined, undefined])).toBeUndefined();
  });

  it('keeps the error of a search while its new try shows the rows of the last one', () => {
    const again = { ...query({ data: ['old'], isPending: false }), isPlaceholderData: true };

    expect(isLoadFailed(withoutPlaceholder({ ...again, isFetchedAfterMount: true }))).toBe(true);
    // The first load of a new search is not a failure.
    expect(isLoadFailed(withoutPlaceholder(again))).toBe(false);
  });
});

describe('the text of an error', () => {
  it('is the one of the app, never the raw text', () => {
    const cut = new ScyllaError('Failed to fetch', { code: 'UNAVAILABLE', raw: true });

    expect(errorTextOf(cut)).toBe("Can't reach the server. Try again in a moment.");
    expect(errorTextOf(new Error('raw text'))).toBe('Something went wrong. Try again in a moment.');
  });

  it('is none with no error: an ErrorState keeps its text while the new try runs', () => {
    expect(errorTextOf(null)).toBeUndefined();
  });
});
