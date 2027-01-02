/** The most jobs at once of a runner: `Host::MAX_CAPACITY` of the server. */
export const MAX_RUNNER_CAPACITY = 256;

/** The jobs at once that a person typed: a whole number from 1 to the limit, else `null`. */
export const runnerCapacityOf = (text: string): number | null => {
  const typed = text.trim();
  const capacity = /^\d+$/.test(typed) ? Number(typed) : 0;
  return capacity >= 1 && capacity <= MAX_RUNNER_CAPACITY ? capacity : null;
};
