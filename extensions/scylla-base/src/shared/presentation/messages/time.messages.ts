import { msg } from '@lingui/core/macro';

/** The units of a duration, short. The number and the no-break space come from `date-utils.ts`. */
export const unitMessages = {
  day: msg({ context: 'unit', message: 'd' }),
  hour: msg({ context: 'unit', message: 'h' }),
  minute: msg({ context: 'unit', message: 'min' }),
  second: msg({ context: 'unit', message: 's' }),
};

/** `age` is a duration in one unit, as `formatCoarseDuration` gives it. */
export const ageMessages = {
  now: msg({ context: 'age', message: 'now' }),
  ago: (age: string) => msg({ context: 'age', message: `${age} ago` }),
  in: (age: string) => msg({ context: 'age', message: `in ${age}` }),
};
