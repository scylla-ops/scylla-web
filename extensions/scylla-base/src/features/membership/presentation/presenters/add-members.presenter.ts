import { i18n } from '@lingui/core';
import { roleName, type RoleEntity } from '@base/features/roles';
import {
  addsInProject,
  addsNothingInProject,
  inEveryProject,
} from '../messages/membership.messages.ts';

export interface SummaryInput {
  roles: readonly RoleEntity[];
  /** The names in `Grant`. */
  workspaceRoles: readonly string[];
  projectRows: readonly { role: string; projectName: string }[];
  workspaceName: string;
}

/** A role of the workspace and a role of a project can have the same grant name, for example `admin`. */
export const byGrantName = (
  roles: readonly RoleEntity[],
  level: RoleEntity['level'],
  name: string,
): RoleEntity | undefined => roles.find(role => role.level === level && role.grantName === name);

/** The text of "What they get": what each role adds on top of the roles of the workspace. */
export const summaryLines = ({
  roles,
  workspaceRoles,
  projectRows,
  workspaceName,
}: SummaryInput): string[] => {
  const fromWorkspace = workspaceRoles
    .map(name => byGrantName(roles, 'workspace', name))
    .filter((role): role is RoleEntity => role !== undefined);
  const covered = new Set(fromWorkspace.flatMap(role => role.permissions));

  const lines = fromWorkspace.map(role =>
    i18n._(inEveryProject(roleName(role), workspaceName, role.permissions.length)),
  );
  for (const row of projectRows) {
    const role = byGrantName(roles, 'project', row.role);
    if (!role || !row.projectName) continue;
    const added = role.permissions.filter(id => !covered.has(id)).length;
    lines.push(
      added > 0
        ? i18n._(addsInProject(roleName(role), added, row.projectName))
        : i18n._(addsNothingInProject(roleName(role), row.projectName)),
    );
  }
  return lines;
};
