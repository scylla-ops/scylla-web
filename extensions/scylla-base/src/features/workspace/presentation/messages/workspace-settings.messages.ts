import { msg } from '@lingui/core/macro';

export const workspaceSettingsMessages = {
  title: msg`General`,
  description: (workspace: string) =>
    msg`Settings of the workspace ${workspace}. Only admins of ${workspace} see this page.`,
  personalTokens: (workspace: string) => msg`Personal tokens in ${workspace}`,
  personalTokensBody: (workspace: string) =>
    msg`Members can use their personal tokens on the projects, pipelines and secrets of ${workspace}. When this is off, ${workspace} refuses all personal tokens. App tokens and CI identities keep working.`,
  tokensLoadError: msg`We couldn't load the personal tokens`,
  hint: msg`If an instance admin turns off personal tokens for the whole server, this setting is off and locked.`,
  lockedHint: msg`An instance admin turned personal tokens off on this server, so this switch is off and locked.`,
  confirmTitle: (workspace: string) => msg`Turn off personal tokens in ${workspace}?`,
  confirmBody: (workspace: string) =>
    msg`${workspace} will refuse them: scripts that use them get “403 Permission denied” here. They still work in other workspaces, and app tokens and CI identities keep working. You can turn them on again at any time.`,
  confirm: msg`Turn off`,
  turnedOn: msg`Personal tokens allowed in this workspace`,
  turnedOff: msg`Personal tokens refused in this workspace`,
  timeZone: msg`Time zone`,
  timeZoneOf: (workspace: string) => msg`Time zone of ${workspace}`,
  timeZoneBody: (workspace: string, browser: string) =>
    msg`Statistics for ${workspace} use this time zone. Your browser is set to ${browser}.`,
  thisBrowser: msg`This browser`,
  findTimeZone: msg`Find a time zone`,
  timeZoneSaved: msg`Time zone saved`,
};
