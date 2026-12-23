import { msg } from '@lingui/core/macro';

export const appsMessages = {
  app: msg`App`,
  apps: msg`Apps`,
  keyRevoked: msg`Key revoked`,
  roles: msg`Roles`,
  rolesDescription: msg`An app gets the roles of the workspace that it needs. A runner needs Runner to run jobs.`,
  noRoles: msg`No role: the app can do nothing yet.`,
  rolesLoadError: msg`Error loading the roles`,
  addRole: msg`Add a role`,
  removeRole: (role: string) => msg`Take back ${role}`,
  deleted: msg`App deleted`,
  runnerDeleted: msg`Runner deleted`,
  copyUninstall: msg`Copy uninstall command`,
  namedDeleted: (name: string) => msg`${name} is deleted.`,
  keyRenamed: msg`Key renamed`,
  accessChanged: msg`Access changed`,
  labelsChanged: msg`Labels changed`,
  iconChanged: msg`Icon changed`,
  iconNotSaved: (reason: string) => msg`The app is created, but its icon is not saved: ${reason}`,
  runnerIconNotSaved: (reason: string) =>
    msg`The runner is created, but its icon is not saved: ${reason}`,
  disabledToast: (name: string) => msg`${name} is disabled`,
  enabledToast: (name: string) => msg`${name} is enabled`,
  noRunnerConnected: msg`Jobs are waiting and no runner is connected.`,
  jobsQueuedCheckRunners: msg`Jobs are waiting. Ask an admin whether a runner is connected.`,
  setUpARunner: msg`Set up a runner`,
};
