import { msg, plural } from '@lingui/core/macro';

/** The texts of "Activity". */
export const activityMessages = {
  sinceVisit: msg({ context: 'activity', message: 'since your visit' }),
  sinceTime: (time: string) => msg({ context: 'activity', message: `since ${time}` }),
  newCount: (count: number) => msg({ context: 'activity', message: `${count} new` }),
  eventsSinceVisit: (count: number) =>
    msg({
      context: 'activity',
      message: plural(count, { one: 'event since your visit', other: 'events since your visit' }),
    }),
  sinceVisitAt: (time: string) => msg({ context: 'activity', message: `Since your visit at ${time}` }),
  events: (count: number) => msg({ context: 'activity', message: `${count} events` }),
  earlier: msg({ context: 'activity', message: 'Earlier' }),
  readable: msg({ context: 'activity', message: 'Only events from projects and areas you have access to are shown.' }),
  seeAll: msg({ context: 'activity', message: 'See all' }),
  nothing: msg({ context: 'activity', message: 'No activity yet' }),
  nothingText: msg({ context: 'activity', message: 'The changes of the jobs, triggers, secrets, members, connections and runners show here.' }),
  fireFailed: msg({ context: 'activity', message: 'fire failed' }),
  timeMissed: msg({ context: 'activity', message: 'time missed' }),
  queueFull: (limit: string) =>
    msg({ context: 'activity', message: `queue full at ${limit} waiting jobs: the oldest ones were cancelled` }),
  triggerCreated: (name: string) => msg({ context: 'activity', message: `added the trigger ${name}` }),
  triggerUpdated: (name: string) => msg({ context: 'activity', message: `changed the trigger ${name}` }),
  triggerDeleted: (name: string) => msg({ context: 'activity', message: `deleted the trigger ${name}` }),
  triggerEnabled: (name: string) => msg({ context: 'activity', message: `turned on the trigger ${name}` }),
  triggerDisabled: (name: string) => msg({ context: 'activity', message: `turned off the trigger ${name}` }),
  secretCreated: (name: string) => msg({ context: 'activity', message: `added the secret ${name}` }),
  secretUpdated: (name: string) => msg({ context: 'activity', message: `rotated the secret ${name}` }),
  secretDeleted: (name: string) => msg({ context: 'activity', message: `deleted the secret ${name}` }),
  memberJoined: msg({ context: 'activity', message: 'joined the workspace' }),
  invitedBy: (name: string) => msg({ context: 'activity', message: `invited by ${name}` }),
  roleGranted: (role: string, name: string) => msg({ context: 'activity', message: `gave the role ${role} to ${name}` }),
  roleRevoked: (role: string, name: string) => msg({ context: 'activity', message: `took the role ${role} from ${name}` }),
  connected: msg({ context: 'activity', message: 'connected' }),
  disconnected: msg({ context: 'activity', message: 'disconnected' }),
  broken: (reason: string) => msg({ context: 'activity', message: `broken: ${reason}` }),
  repositoriesAdded: (count: number) => msg({ context: 'activity', message: `${count} repositories added` }),
  repositoriesRemoved: (count: number) => msg({ context: 'activity', message: `${count} repositories removed` }),
  byName: (name: string) => msg({ context: 'activity', message: `by ${name}` }),
  slots: (count: string) => msg({ context: 'activity', message: `${count} slots` }),
  addedBy: (name: string) => msg({ context: 'activity', message: `added by ${name}` }),
};
