// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { runnerLabelIssue, MAX_RUNNER_LABELS, sameRunnerLabels } from '../runner-label.struct.ts';

describe('runnerLabelIssue', () => {
  it('takes the labels of the rule of the server', () => {
    for (const label of ['deploy', 'x64', 'gpu.a100', 'eu-west_1', '9', 'a'.repeat(32)]) {
      expect(runnerLabelIssue(label, [])).toBeNull();
    }
  });

  it('refuses a label with the wrong form', () => {
    for (const label of ['', 'Deploy', '-deploy', '.x', 'prod host', 'a'.repeat(33), 'été']) {
      expect(runnerLabelIssue(label, [])).toBe('format');
    }
  });

  it('refuses a second copy and a label after the 16th', () => {
    const full = Array.from({ length: MAX_RUNNER_LABELS }, (_, index) => `l${index}`);

    expect(runnerLabelIssue('deploy', ['deploy'])).toBe('duplicate');
    expect(runnerLabelIssue('more', full)).toBe('too-many');
    expect(runnerLabelIssue('more', full.slice(1))).toBeNull();
  });
});

describe('sameRunnerLabels', () => {
  it('compares the labels and their order', () => {
    expect(sameRunnerLabels(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(sameRunnerLabels(['a', 'b'], ['b', 'a'])).toBe(false);
    expect(sameRunnerLabels(['a'], ['a', 'b'])).toBe(false);
  });
});
