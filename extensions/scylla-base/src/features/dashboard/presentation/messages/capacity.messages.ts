import { msg } from '@lingui/core/macro';

/** The texts of "Capacity". */
export const capacityMessages = {
  title: msg({ context: 'capacity', message: 'Capacity' }),
  runners: msg({ context: 'capacity', message: 'runners' }),
  runnersOf: (online: number, total: number) => msg({ context: 'capacity', message: `${online} of ${total} runners` }),
  onlineOf: (online: number, total: number) => msg({ context: 'capacity', message: `${online}/${total} online` }),
  slotsBusy: msg({ context: 'capacity', message: 'slots busy' }),
  /** After a number: "3" "of 8 slots busy". One slot has its own words in French. */
  ofSlotsBusy: (slots: number) => msg({ context: 'capacity', message: `of ${slots} slots busy` }),
  oneOfSlotsBusy: (slots: number) => msg({ context: 'capacity, one busy slot', message: `of ${slots} slots busy` }),
  offline: msg({ context: 'capacity', message: 'offline' }),
  runnersOnline: msg({ context: 'capacity', message: 'runners online' }),
  waitP50: msg({ context: 'capacity', message: 'wait for a runner (p50)' }),
  runner: msg({ context: 'capacity', message: 'Runner' }),
  slots: msg({ context: 'capacity', message: 'Slots' }),
  cpu: msg({ context: 'capacity', message: 'CPU' }),
  ram: msg({ context: 'capacity', message: 'RAM' }),
  cpuCount: (count: number) => msg({ context: 'capacity', message: `${count} CPU` }),
  noRuntime: msg({ context: 'capacity', message: 'no container runtime' }),
  offlineFor: (time: string) => msg({ context: 'capacity', message: `offline for ${time}` }),
  busyLastDay: msg({ context: 'capacity', message: 'Busy slots · last 24\u00a0h' }),
  averagePerHour: (capacity: number) =>
    msg({ context: 'capacity', message: `average per hour · capacity ${capacity}` }),
  /** The runners that the list has no room for. */
  moreRunners: (count: number) => msg({ context: 'capacity', message: `+ ${count} more` }),
  noRunner: msg({ context: 'capacity', message: 'No runner' }),
};
