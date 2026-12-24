import { msg } from '@lingui/core/macro';

export const runnerWidgetMessages = {
  online: msg({ context: 'runner widget', message: 'online' }),
  offline: msg({ context: 'runner widget', message: 'offline' }),
  jobsOf: (busy: number, slots: number) => msg({ context: 'runner widget', message: `${busy} of ${slots} jobs` }),
  slotsOf: (busy: number, slots: number) => msg({ context: 'runner widget', message: `${busy} of ${slots} slots` }),
  seenNow: msg({ context: 'runner widget', message: 'seen now' }),
  offlineFor: (time: string) => msg({ context: 'runner widget', message: `offline for ${time}` }),
  cpu: msg({ context: 'runner widget', message: 'CPU' }),
  ram: msg({ context: 'runner widget', message: 'RAM' }),
  cpuDay: msg({ context: 'runner widget', message: 'CPU · 24\u00a0h' }),
  ramDay: msg({ context: 'runner widget', message: 'RAM · 24\u00a0h' }),
  cpuCount: (count: number) => msg({ context: 'runner widget', message: `${count} CPU` }),
  running: msg({ context: 'runner widget', message: 'Running' }),
  nowRunning: (busy: number, slots: number) =>
    msg({ context: 'runner widget', message: `Now running · ${busy} of ${slots} slots` }),
  nothingRuns: msg({ context: 'runner widget', message: 'No job runs' }),
  attempt: (step: string, attempt: number, max: number) =>
    msg({ context: 'runner widget', message: `${step} · attempt ${attempt} of ${max}` }),
  jobsIn: (period: string) => msg({ context: 'runner widget', message: `jobs · ${period}` }),
  success: msg({ context: 'runner widget', message: 'success' }),
  median: msg({ context: 'runner widget', message: 'median' }),
  p95: msg({ context: 'runner widget', message: 'p95' }),
  recentJobs: msg({ context: 'runner widget', message: 'Recent jobs' }),
  recent: msg({ context: 'runner widget', message: 'Recent' }),
  openRunner: msg({ context: 'runner widget', message: 'Open runner' }),
  noSample: msg({ context: 'runner widget', message: 'No sample in the last 24 hours' }),
  noTarget: msg({ context: 'runner widget', message: 'No runner chosen' }),
  noTargetText: msg({ context: 'runner widget', message: 'Edit the dashboard and choose a runner in Data.' }),
  gone: msg({ context: 'runner widget', message: 'This runner is gone' }),
  goneText: msg({
    context: 'runner widget',
    message: 'It was deleted, or you cannot see it. Choose another runner in Data.',
  }),
};
