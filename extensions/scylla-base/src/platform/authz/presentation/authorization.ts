import { contextStore } from '@platform/context';
import { permissionsStore } from '@platform/authz/presentation/stores/permissions.store.ts';
import { toRune } from '@scylla/ui/stores';
import type { Permission } from '@platform/authz/domain/structs/permission.struct.ts';
import {
  canAccess,
  type PermissionTarget,
} from '@platform/authz/domain/structs/effective-permissions.struct.ts';

/** A route's `permission` is a `Permission`: `can` below is the access policy of the core. */
declare module '@scylla/core-sdk' {
  interface Register {
    permission: Permission;
  }
}

const readPermissions = toRune(permissionsStore);
const readContext = toRune(contextStore);

/** Reactive in a `$derived`. Denies while the permissions are not loaded yet. */
export const can = (permission: Permission, target?: PermissionTarget): boolean => {
  const effective = readPermissions().permissions;
  if (!effective) return false;

  const { workspace, project } = readContext();

  return canAccess(effective, permission, {
    workspaceId: target?.workspaceId ?? workspace.id ?? undefined,
    projectId: target?.projectId ?? project.id ?? undefined,
  });
};

/**
 * The permissions of the active workspace are there. False just after a change of workspace, until
 * the server answers for the new one: the store then holds the permissions of the old one.
 */
export const authorizationReady = (): boolean => {
  const { permissions } = readPermissions();
  if (!permissions) return false;
  const { readFor } = permissions;
  return !readFor || readFor.workspaceId === readContext().workspace.id;
};

/**
 * As `authorizationReady`, for the active project too: only then does a refusal of `can` count. A
 * permission of the workspace also covers its projects, thus a page that is allowed does not wait.
 */
export const authorizationSettled = (): boolean => {
  const readFor = readPermissions().permissions?.readFor;
  return authorizationReady() && (!readFor || readFor.projectId === readContext().project.id);
};
