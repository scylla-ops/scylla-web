// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { MAX_RUNNER_CAPACITY, runnerCapacityOf } from '../runner-capacity.struct.ts';

describe('runnerCapacityOf', () => {
  it.each([
    ['1', 1],
    ['256', MAX_RUNNER_CAPACITY],
    [' 12 ', 12],
  ])('reads "%s"', (text, capacity) => {
    expect(runnerCapacityOf(text)).toBe(capacity);
  });

  it.each(['', '   ', '0', '257', '-1', '1.5', '1e2', 'abc', '2 jobs'])('refuses "%s"', text => {
    expect(runnerCapacityOf(text)).toBeNull();
  });
});
