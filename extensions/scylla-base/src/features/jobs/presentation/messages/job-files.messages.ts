import { msg } from '@lingui/core/macro';

/** The files that the nodes of a job keep. */
export const jobFilesMessages = {
  title: msg`Files`,
  waiting: msg`Ready when the node ends`,
  until: (day: string) => msg`Until ${day}`,
  untilHint: (date: string) => msg`Deleted on ${date}, or before if the server needs the space.`,
  noMatch: (paths: string) => msg`No file found for ${paths}`,
  nothingFound: msg`No file to keep`,
  // `context`: in French, the files take a plural form.
  expired: (day: string) => msg({ context: 'files', message: `Expired on ${day}` }),
  removedForSpace: (day: string) => msg`Deleted on ${day} to free space on the server`,
  tooLarge: (limit: string) => msg`Not kept: the files of this job go above ${limit}`,
  // The instance keeps no file now, so the server does not tell the limit.
  tooLargeNow: msg`Not kept: the files of this job are too large`,
  storageFull: msg`Not kept: the server has no space left for files`,
  notSent: msg`Not kept: the log of the node gives the reason`,
  stopped: msg`Not kept: the node was stopped`,
  notRun: msg`The node did not run`,
  filesOff: msg`This instance does not keep files. The instance admin can turn this on.`,
  filesFork: msg`The files of a job from a fork are not kept.`,
  download: msg`Download`,
  downloadOf: (node: string) => msg`Download the files of ${node}`,
};
