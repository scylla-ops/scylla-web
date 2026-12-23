import type { ObjectKind, ObjectRef } from '../structs/object-ref.struct.ts';

/** The server sends no role of the instance in a read of the members. */
export type MemberScopeKind = Exclude<ObjectKind, 'platform'>;

/** One role of a member, with the scope where it is given. */
export interface MemberRoleEntity {
  scopeKind: MemberScopeKind;
  scopeId: string;
  scopeName: string;
  /** The name in `Grant` and `Revoke`. */
  role: string;
  /** The key in `RoleService`. */
  roleKey: string;
  roleName: string;
  /** Absent for a grant older than this field. */
  grantedAt?: Date;
  grantedBy?: string;
}

export interface MemberEntity {
  actorId: string;
  /** `user` for a person, `app` for a machine. */
  actorKind: string;
  displayName: string;
  handle: string;
  /** An app that runs jobs: a runner. */
  runner: boolean;
  roles: MemberRoleEntity[];
  /** The URL of the photo of a person, or of the image of the icon of an app. */
  avatarUrl?: string;
  /** The color of the initials of a person, or of the glyph of an app. */
  avatarColor?: string;
  /** The glyph of the icon of an app, a name of `ENTITY_GLYPHS`. */
  avatarGlyph?: string;
}

/** The role that gives a permission. */
export interface AccessSourceEntity {
  scopeKind: MemberScopeKind;
  scopeId: string;
  scopeName: string;
  roleKey: string;
  roleName: string;
}

/** What one actor can do on one object. */
export interface MemberAccessEntity {
  member?: MemberEntity;
  /** A permission of the catalog that is not here, the actor does not have. */
  sources: ReadonlyMap<string, readonly AccessSourceEntity[]>;
}

/** A role that an actor got or lost on one object. */
export interface MemberRoleChange {
  object: ObjectRef;
  /** The name in `Grant` and `Revoke`. */
  role: string;
  actorId: string;
}

/** What a member shows of a role, and the change does not say. */
export type KnownRole = Pick<MemberRoleEntity, 'roleKey' | 'roleName' | 'scopeName'>;

const isRoleOf = (role: MemberRoleEntity, { object, role: name }: MemberRoleChange): boolean =>
  role.scopeKind === object.kind && role.scopeId === object.id && role.role === name;

/**
 * The members after the role was taken back; the same list when none changes. As on the server, a
 * member with no role left is not in the list, and a person who loses the last role of the
 * workspace also loses the roles on its projects.
 */
export const withRevokedRole = (
  members: readonly MemberEntity[],
  change: MemberRoleChange,
): readonly MemberEntity[] => {
  const holds = (member: MemberEntity) =>
    member.actorId === change.actorId && member.roles.some(role => isRoleOf(role, change));
  if (!members.some(holds)) return members;

  return members.flatMap(member => {
    if (!holds(member)) return [member];
    const roles = member.roles.filter(role => !isRoleOf(role, change));
    const leavesWorkspace =
      change.object.kind === 'workspace' &&
      member.actorKind === 'user' &&
      !roles.some(role => role.scopeKind === 'workspace');
    return leavesWorkspace || roles.length === 0 ? [] : [{ ...member, roles }];
  });
};

/**
 * The members after the role was given; the same list when none changes. The list does not know an
 * actor that is not in it, nor a role with no `known`: the next read shows them.
 */
export const withGrantedRole = (
  members: readonly MemberEntity[],
  change: MemberRoleChange & { known?: KnownRole },
): readonly MemberEntity[] => {
  const { object, role, actorId, known } = change;
  if (!known || object.kind === 'platform') return members;

  const given: MemberRoleEntity = { scopeKind: object.kind, scopeId: object.id, role, ...known };
  const gets = (member: MemberEntity) =>
    member.actorId === actorId && !member.roles.some(one => isRoleOf(one, change));
  if (!members.some(gets)) return members;
  return members.map(member =>
    gets(member) ? { ...member, roles: [...member.roles, given] } : member,
  );
};

/** True when a member has a role on the object: the list is of this object, or of one around it. */
export const showsObject = (members: readonly MemberEntity[], object: ObjectRef): boolean =>
  members.some(member =>
    member.roles.some(role => role.scopeKind === object.kind && role.scopeId === object.id),
  );
