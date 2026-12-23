import { getModuleDomain, getQueryClient, mutationOptions, queryOptions } from '@scylla/core-sdk';
import { permissionsStore, type EffectiveScope } from '@platform/authz';
import type { AccessModule } from '../access.module.ts';
import {
  withGrantedEntry,
  withRevokedEntry,
  type AccessEntryEntity,
} from '../domain/entities/access-entry.entity.ts';
import {
  showsObject,
  withGrantedRole,
  withRevokedRole,
  type KnownRole,
  type MemberAccessEntity,
  type MemberEntity,
  type MemberRoleChange,
} from '../domain/entities/member.entity.ts';
import {
  platformRef,
  projectRef,
  workspaceRef,
  PLATFORM_ID,
  type ObjectRef,
} from '../domain/structs/object-ref.struct.ts';
import {
  EVERY_USER,
  SCOPE_OF,
  namesFor,
  permissionsFrom,
} from '../domain/structs/permission-map.struct.ts';

const repository = () => getModuleDomain<typeof AccessModule.domain>('access').accessRepository;

const ACCESS_QUERY_ROOT = 'access';
export const ACCESS_QUERY_KEY = (object: ObjectRef) =>
  [ACCESS_QUERY_ROOT, object.kind, object.id] as const;

const MEMBERS_QUERY_ROOT = 'members';

/** The permissions of the caller on one object, as one scope of the store. */
const scopeOf = async (object: ObjectRef): Promise<EffectiveScope> => {
  const allowed = await repository().check(object, namesFor(object.kind));
  return {
    scope: SCOPE_OF[object.kind],
    scopeId: object.id === PLATFORM_ID ? '' : object.id,
    access: { kind: 'restricted', permissions: permissionsFrom(object.kind, allowed) },
  };
};

export const accessQueries = {
  /** Each member of a workspace or of a project. */
  members: (object: ObjectRef | null, options: { enabled?: boolean } = {}) =>
    queryOptions({
      queryKey: [MEMBERS_QUERY_ROOT, object?.kind ?? '', object?.id ?? ''] as const,
      queryFn: () => repository().listMembers(object!),
      enabled: (options.enabled ?? true) && !!object?.id,
    }),

  /** What one actor can do on a workspace or on a project. */
  memberAccess: (actorId: string, object: ObjectRef | null, options: { enabled?: boolean } = {}) =>
    queryOptions({
      queryKey: [
        MEMBERS_QUERY_ROOT,
        'access',
        actorId,
        object?.kind ?? '',
        object?.id ?? '',
      ] as const,
      queryFn: () => repository().memberAccess(actorId, object!),
      enabled: (options.enabled ?? true) && !!object?.id && actorId.length > 0,
    }),

  /** The permissions of the catalog that the caller holds on an object. */
  held: (object: ObjectRef | null, options: { enabled?: boolean } = {}) =>
    queryOptions({
      queryKey: [ACCESS_QUERY_ROOT, 'held', object?.kind ?? '', object?.id ?? ''] as const,
      queryFn: () => repository().heldPermissions(object!),
      enabled: (options.enabled ?? true) && !!object?.id,
    }),

  /** What the caller can do on any object. `can()` knows only the active ones. */
  myScope: (object: ObjectRef) =>
    queryOptions({
      queryKey: [ACCESS_QUERY_ROOT, 'my-scope', object.kind, object.id] as const,
      queryFn: () => scopeOf(object),
    }),

  /** The roles on an object: its members. */
  list: (object: ObjectRef | null, options: { enabled?: boolean } = {}) =>
    queryOptions({
      queryKey: ACCESS_QUERY_KEY(object ?? { kind: 'workspace', id: '' }),
      queryFn: () => repository().listAccess(object!),
      enabled: (options.enabled ?? true) && !!object?.id,
    }),
};

let current = { workspaceId: null as string | null, projectId: null as string | null };

/**
 * Every `can()` reads the store this writes: the permissions on the platform, on the active
 * workspace and on the active project, each one in one `CheckPermissions` call.
 */
export const refreshMyPermissions = async (): Promise<void> => {
  const setPermissions = permissionsStore.getState().setPermissions;
  if (!localStorage.getItem('userId')) {
    setPermissions({ scopes: [] });
    return;
  }

  const { workspaceId, projectId } = current;
  const objects = [
    platformRef,
    ...(workspaceId ? [workspaceRef(workspaceId)] : []),
    ...(projectId ? [projectRef(projectId)] : []),
  ];
  try {
    const scopes = await Promise.all(objects.map(scopeOf));
    const everyUser: EffectiveScope = {
      scope: SCOPE_OF.platform,
      scopeId: '',
      access: { kind: 'restricted', permissions: [...EVERY_USER] },
    };
    setPermissions({ scopes: [...scopes, everyUser] });
  } catch {
    // On failure: no permissions. The backend still enforces.
    setPermissions({ scopes: [] });
  }
};

/** Reloads only when user, workspace or project change. */
let lastSyncedKey: string | null = null;

export const syncMyPermissions = (workspaceId: string | null, projectId: string | null): void => {
  const userId = localStorage.getItem('userId') ?? '';
  const key = `${userId}/${workspaceId ?? ''}/${projectId ?? ''}`;
  if (lastSyncedKey === key) return;

  lastSyncedKey = key;
  current = { workspaceId, projectId };
  void refreshMyPermissions();
};

/** For tests and sign-out. */
export const resetPermissionSync = (): void => {
  lastSyncedKey = null;
};

/** A role change can change what the caller may do: its permissions reload too. */
const afterAccessChange = (object: ObjectRef) => {
  void getQueryClient().invalidateQueries({ queryKey: ACCESS_QUERY_KEY(object) });
  void getQueryClient().invalidateQueries({ queryKey: [MEMBERS_QUERY_ROOT] });
  void refreshMyPermissions();
};

export interface RoleChange extends MemberRoleChange {
  /** For `grant`: what the lists of the members show of the role before their refresh. */
  known?: KnownRole;
}

type Members = readonly MemberEntity[];

/**
 * Writes a role change in the lists that the cache holds: a refresh that fails keeps them, and
 * they would show the role as it was. `change` gets the members of a list and the object of the
 * list. What the roles of a member give (`sources`) stays: only the server computes it.
 */
const writeInMembers = (
  actorId: string,
  change: (members: Members, list: { kind: string; id: string }) => Members,
) => {
  const queryClient = getQueryClient();
  const entries = queryClient.getQueriesData<Members | MemberAccessEntity>({
    queryKey: [MEMBERS_QUERY_ROOT],
  });
  for (const [key, data] of entries) {
    if (!data) continue;
    const [kind, id] = key.slice(-2) as [string, string];
    const ofOneMember = 'sources' in data;
    const before = ofOneMember ? (data.member?.actorId === actorId ? [data.member] : []) : data;
    const after = change(before, { kind, id });
    if (after === before) continue;
    queryClient.setQueryData(
      key,
      ofOneMember ? { sources: data.sources, ...(after[0] && { member: after[0] }) } : after,
    );
  }
};

type Entries = readonly AccessEntryEntity[];

/** As `writeInMembers`, for the list of the roles on the object. */
const writeInEntries = (object: ObjectRef, change: (entries: Entries) => Entries) => {
  getQueryClient().setQueryData<Entries>(
    ACCESS_QUERY_KEY(object),
    entries => entries && change(entries),
  );
};

export const accessMutations = {
  grant: () =>
    mutationOptions({
      mutationFn: ({ object, role, actorId }: RoleChange) =>
        repository().grant(object, role, actorId),
      onSuccess: (_result, change) => {
        const { object } = change;
        // A role on a project also shows in the workspace of the project, which no key names.
        writeInMembers(change.actorId, (members, list) =>
          (list.kind === object.kind && list.id === object.id) || showsObject(members, object)
            ? withGrantedRole(members, change)
            : members,
        );
        writeInEntries(object, entries => withGrantedEntry(entries, change));
        afterAccessChange(object);
      },
    }),

  revoke: () =>
    mutationOptions({
      mutationFn: ({ object, role, actorId }: RoleChange) =>
        repository().revoke(object, role, actorId),
      onSuccess: (_result, change) => {
        writeInMembers(change.actorId, members => withRevokedRole(members, change));
        writeInEntries(change.object, entries => withRevokedEntry(entries, change));
        afterAccessChange(change.object);
      },
    }),
};
