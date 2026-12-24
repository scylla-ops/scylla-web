import { msg, plural } from '@lingui/core/macro';

/** The texts of "Needs you". */
export const attentionMessages = {
  openNow: (count: number) =>
    msg({ context: 'attention', message: plural(count, { one: 'open now', other: 'open now' }) }),
  nothingOpen: msg({ context: 'attention', message: 'nothing open' }),
  open: (count: number) =>
    msg({ context: 'attention', message: plural(count, { one: 'open', other: 'open' }) }),
  newCount: (count: number) => msg({ context: 'attention', message: `${count} new` }),
  newMark: msg({ context: 'attention', message: 'new' }),
  newSince: (count: number, time: string) =>
    msg({ context: 'attention', message: `${count} new since your visit at ${time}` }),
  newSinceFirst: (count: number) => msg({ context: 'attention', message: `${count} new` }),
  more: (count: number) => msg({ context: 'attention', message: `+ ${count} more` }),
  seeAll: msg({ context: 'attention', message: 'See all' }),
  seeAllCount: (count: number) => msg({ context: 'attention', message: `See all ${count}` }),
  allClear: msg({ context: 'attention', message: 'All clear' }),
  allClearText: msg({
    context: 'attention',
    message:
      "Nothing needs you right now. You'll see an item here when a job or a trigger fails, or when a scheduled run is missed, until it's fixed.",
  }),
  failed: msg({ context: 'attention', message: 'failed' }),
  fireFailed: msg({ context: 'attention', message: 'fire failed' }),
  orphaned: msg({ context: 'attention', message: 'orphaned' }),
  timeMissed: msg({ context: 'attention', message: 'time missed' }),
  runnerOffline: msg({ context: 'attention', message: 'runner offline' }),
  approval: msg({ context: 'attention', message: 'approval' }),
  logs: msg({ context: 'attention', message: 'Logs' }),
  runner: msg({ context: 'attention', message: 'Runner' }),
};
