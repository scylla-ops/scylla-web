/**
 * A label of a runner. A pipeline asks labels, and only a runner with each of them runs its
 * jobs. The rule of the server: 1 to 32 lower case letters, digits, dots, dashes or underscores,
 * with a letter or a digit first.
 */
export const RUNNER_LABEL_PATTERN = /^[a-z0-9][a-z0-9._-]{0,31}$/;

/** The most labels that the admins give to a runner, and that a pipeline asks. */
export const MAX_RUNNER_LABELS = 16;

/** Why a label cannot go in a list. */
export type RunnerLabelIssue = 'format' | 'duplicate' | 'too-many';

/** The issue of a new label for a list, or `null` when the list takes it. Trim the text first. */
export const runnerLabelIssue = (
  label: string,
  labels: readonly string[],
): RunnerLabelIssue | null => {
  if (!RUNNER_LABEL_PATTERN.test(label)) return 'format';
  if (labels.includes(label)) return 'duplicate';
  if (labels.length >= MAX_RUNNER_LABELS) return 'too-many';
  return null;
};

/** The two lists have the same labels in the same order. */
export const sameRunnerLabels = (one: readonly string[], other: readonly string[]): boolean =>
  one.length === other.length && one.every((label, index) => label === other[index]);
