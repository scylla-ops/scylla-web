import { msg, plural } from '@lingui/core/macro';

/** The texts of the widgets of the view mode. */
export const viewMessages = {
  lastTwentyFourHours: msg`Last 24 hours`,
  jobsAndFailed: (jobs: number, failed: number) =>
    msg`${plural(jobs, { one: '# job', other: '# jobs' })} · ${failed} failed`,
  noJobInDay: msg`No job in the last 24 hours`,

  summary: msg`Summary`,
  oneThing: msg`1 thing`,
  things: (count: number) => msg`${count} things`,
  needsYouOne: msg`needs you.`,
  needYou: msg`need you.`,
  allClear: msg`All clear.`,
  restIsFine: (running: number, waiting: number, green: number, total: number) =>
    msg`The rest is fine: ${running} jobs run now, ${waiting} wait for a runner, and ${green} of ${total} pipelines are green.`,
  allIsFine: (running: number, waiting: number, green: number, total: number) =>
    msg`Nothing needs you: ${running} jobs run now, ${waiting} wait for a runner, and ${green} of ${total} pipelines are green.`,

  running: (count: number) => msg`${count} running`,
  waiting: (count: number) => msg`${count} waiting`,
  runnersOnline: (online: number, total: number) => 
    msg`${plural(total, {
      one: `${online} of ${total} runner online`,
      other: `${online} of ${total} runners online`,
    })}`,
  runnersOf: (online: number, total: number) => msg`${online} of ${total} runners`,
  ofTotal: (part: number, total: number) => msg`${part} of ${total}`,
  longest: (duration: string) => msg`longest ${duration}`,
  offline: (name: string) => msg`${name} offline`,
  allOnline: msg`all online`,
  nothingRuns: msg`nothing runs`,
  nothingWaits: msg`nothing waits`,
  noRunner: msg`No runner`,

  runners: msg`Runners`,
  slotsBusy: (busy: number, total: number) => msg`${busy} of ${total} job slots busy`,
  runnersOnlineLower: msg`runners online`,

  pipelinesGreen: (green: number, total: number) => msg`${green} of ${total} green`,

  runsPerDay: msg`Runs per day`,
  runsPerHour: msg`Runs per hour`,
  runsPerWeek: msg`Runs per week`,
  runMinutes: msg`Run minutes`,
  p50RunDuration: msg`p50 run duration`,

  failedAt: (when: string) => msg`Failed · ${when}`,
  orphanedAt: (when: string) => msg`Orphaned · ${when}`,
  approvalSince: (when: string) => msg`Waits for an approval · ${when}`,
  jobOf: (id: string) => msg`Job ${id}`,
  approvalText: msg`A job from a fork waits for a review before it runs.`,
  failedSentence: (name: string, when: string) =>
    msg({ context: 'attention', message: `${name} failed ${when}` }),
  orphanedSentence: (name: string, when: string) =>
    msg({ context: 'attention', message: `${name} lost its runner ${when}` }),
  approvalSentence: (name: string) =>
    msg({ context: 'attention', message: `${name} waits for an approval` }),
  fireFailedSentence: (name: string, when: string) =>
    msg({ context: 'attention', message: `${name} did not fire ${when}` }),
  fireMissedSentence: (name: string, when: string) =>
    msg({ context: 'attention', message: `${name} missed a fire ${when}` }),
  runnerOfflineSentence: (name: string, when: string) =>
    msg({ context: 'attention', message: `${name} went offline ${when}` }),
  perDay: (value: string) => msg`${value} per day`,
  perHour: (value: string) => msg`${value} per hour`,
  perWeek: (value: string) => msg`${value} per week`,
  perHourUnit: msg({ context: 'bars', message: 'per hour' }),
  perDayUnit: msg({ context: 'bars', message: 'per day' }),
  perWeekUnit: msg({ context: 'bars', message: 'per week' }),
  runsUnit: msg({ context: 'bars', message: 'runs' }),
  lastRuns: (count: number) => msg({ context: 'health', message: `last ${count} runs` }),
  pipelineColumn: msg({ context: 'health', message: 'Pipeline' }),
  successColumn: msg({ context: 'health', message: 'Success' }),
  medianColumn: msg({ context: 'health', message: 'Median' }),
  peakRuns: (count: number) => msg({ context: 'bars', message: `peak · ${count} runs` }),
  vsPrevious: (change: string) => msg`${change} vs previous`,
  fireFailedAt: (when: string) => msg`Did not fire · ${when}`,
  timeMissedAt: (when: string) => msg`Time missed · ${when}`,
  runnerOfflineAt: (when: string) => msg`Runner offline · ${when}`,
  fireOf: (trigger: string) => msg`The trigger ${trigger} made no job.`,
  runnerAway: msg`The runner is not connected.`,
  openAndNew: (open: number, fresh: number) => msg`${open} open · ${fresh} new`,
  times: (count: number) => msg`${count} times`,
  newMark: msg({ context: 'attention', message: 'new' }),
  sinceLastVisit: msg`since your last visit`,
  allClearText: msg`No job, fire or runner needs you now.`,
  moreItems: (count: number) => msg`+ ${count} more`,
};
