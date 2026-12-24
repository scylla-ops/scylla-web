/** One role of one actor on an object. An actor with two roles has two entries. */
export interface AccessEntryEntity {
  actorId: string;
  /** `user` for a person, `app` for a machine. */
  actorKind: string;
  displayName: string;
  /** Empty for an actor with no handle. */
  handle: string;
  /** A fixed role, or the role `owner` of a workspace. */
  role: string;
}

interface RoleOfActor {
  actorId: string;
  role: string;
}

/**
 * The entries after a grant that worked. The names of the actor come from its other entries: with
 * none, they are empty until the next read.
 */
export const withGrantedEntry = (
  entries: readonly AccessEntryEntity[],
  { actorId, role }: RoleOfActor,
): readonly AccessEntryEntity[] => {
  const held = entries.filter(entry => entry.actorId === actorId);
  if (held.some(entry => entry.role === role)) return entries;
  const { actorKind = '', displayName = '', handle = '' } = held[0] ?? {};
  return [...entries, { actorId, actorKind, displayName, handle, role }];
};

/** The entries after a role that was taken back. */
export const withRevokedEntry = (
  entries: readonly AccessEntryEntity[],
  { actorId, role }: RoleOfActor,
): readonly AccessEntryEntity[] =>
  entries.filter(entry => entry.actorId !== actorId || entry.role !== role);
