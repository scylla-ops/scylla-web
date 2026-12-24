import { describe, expect, it } from 'vitest';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { fieldErrorsOf, refusedInField } from '../field-refusal.presenter.ts';

const FIELDS = { SLUG_IN_USE: 'slug' } as const;
const taken = new ScyllaError('taken', { code: 'FAILED_PRECONDITION', reason: 'SLUG_IN_USE' });
const down = new ScyllaError('down', { code: 'UNAVAILABLE' });

describe('the refusals that a form shows under a field', () => {
  it('gives the text of the refusal to its field, and nothing for another error', () => {
    expect(fieldErrorsOf(taken, FIELDS)).toEqual({
      slug: 'Another workspace already uses this slug',
    });
    expect(fieldErrorsOf(down, FIELDS)).toEqual({});
    expect(fieldErrorsOf(null, FIELDS)).toEqual({});
  });

  it('stops the toast of this refusal only', () => {
    const { showsOwnError } = refusedInField(FIELDS);

    expect(showsOwnError(taken)).toBe(true);
    expect(showsOwnError(down)).toBe(false);
  });
});
