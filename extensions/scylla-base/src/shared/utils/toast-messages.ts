import { msg } from '@lingui/core/macro';
import type { MessageDescriptor } from '@lingui/core';

export const ToastMessages = {
  // Users
  USER_CREATE: msg`User created`,
  USER_DELETE: msg`User deleted`,
  USER_UPDATE: msg`User information updated`,
  USER_DELETE_OWN_ACCOUNT_ERROR: msg`You cannot delete your own account.`,

  // Workspaces
  WORKSPACE_CREATE: msg`Workspace created`,
  WORKSPACE_DELETE: msg`Workspace deleted`,
  WORKSPACE_UPDATE: msg`Workspace updated`,

  // Projects
  PROJECT_CREATE: msg`Project created`,
  PROJECT_DELETE: msg`Project deleted`,
  PROJECT_UPDATE: msg`Project updated`,
  PROJECT_NAME_REQUIRED_ERROR: msg`Project name is required and you must select a workspace.`,

  // Pipelines
  PIPELINE_CREATE: msg`Pipeline created`,
  PIPELINE_DELETE: msg`Pipeline deleted`,
  PIPELINE_UPDATE: msg`Pipeline edited`,
  PIPELINE_RUN: msg`Pipeline ran`,
  PIPELINE_JOB_QUEUED_WARNING: msg`Job queued: no runner connected`,
  PIPELINE_NO_CONTAINER_RUNTIME: msg`Job queued: it needs a container, and no connected runner has a container runtime`,
  PIPELINE_RUN_CHECK_RUNNERS: msg`Pipeline ran: check that your runners are connected`,
  PIPELINE_DUPLICATE: msg`Pipeline duplicated successfully`,

  // Runners
  RUNNER_ID_COPIED: msg`Runner id copied`,
  RUNNER_ID_COPY_ERROR: msg`Could not copy: select the id manually`,

  // Apps
  APP_ID_COPIED: msg`App id copied`,

  // Secrets
  SECRET_CREATE: msg`Secret created`,
  SECRET_UPDATE: msg`Secret updated`,
  SECRET_DELETE: msg`Secret deleted`,

  // Triggers
  TRIGGER_CREATE: msg`Trigger created`,
  TRIGGER_UPDATE: msg`Trigger updated`,
  TRIGGER_DELETE: msg`Trigger deleted`,
  TRIGGER_ENABLED: msg`Trigger enabled`,
  TRIGGER_DISABLED: msg`Trigger disabled`,
  TRIGGER_FIRED: msg`Trigger fired: run started`,
} as const satisfies Record<string, MessageDescriptor>;
