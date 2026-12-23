import { describe, expect, it, vi } from 'vitest';
import { msg } from '@lingui/core/macro';
import { ScyllaError, type ScyllaErrorCode } from '@shared/utils/scylla-error.ts';
import {
  errorTextOf,
  isLoadFailed,
  loadFailureOf,
  titledLoadFailureOf,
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
    failure?.onRetry();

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

describe('the text of an error', () => {
  it('is the one of the app, never the raw text', () => {
    const cut = new ScyllaError('Failed to fetch', { code: 'UNAVAILABLE', raw: true });

    expect(errorTextOf(cut)).toBe('Server unreachable');
    expect(errorTextOf(new Error('raw text'))).toBe('An unexpected error occurred');
  });

  it('is none with no error: an ErrorState keeps its text while the new try runs', () => {
    expect(errorTextOf(null)).toBeUndefined();
  });
});
