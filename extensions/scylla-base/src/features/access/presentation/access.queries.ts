import { getModuleDomain, getQueryClient, mutationOptions, queryOptions } from '@scylla/core-sdk';
import { permissionsStore, type EffectiveScope, type PermissionContext } from '@platform/authz';
import { contextStore } from '@platform/context';
import { t } from '@scylla/ui/i18n';
import { toast } from '@scylla/ui/utils';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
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
import { accessMessages } from './messages/access.messages.ts';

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

const activeContext = (): PermissionContext => {
  const { workspace, project } = contextStore.getState();
  return { workspaceId: workspace.id, projectId: project.id };
};

/** The person and the objects of a read of the permissions. */
const keyOf = ({ workspaceId, projectId }: PermissionContext): string =>
  `${localStorage.getItem('userId') ?? ''}/${workspaceId ?? ''}/${projectId ?? ''}`;

let lastSyncedKey: string | null = null;
/** The key of the permissions that the store holds from a good read. */
let heldKey: string | null = null;
/** Only the last call writes: an answer that comes late never replaces a newer one. */
let lastRead = 0;

const RETRY_FIRST_MS = 2_000;
const RETRY_MAX_MS = 60_000;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
/** The reads of `key` that failed one after the other: each one doubles the delay. */
let failed = { key: '', times: 0 };

const stopRetry = () => clearTimeout(retryTimer);

/** Reads again without the person, while the person and the objects stay the same. */
const retryLater = (key: string): void => {
  failed = { key, times: failed.key === key ? failed.times + 1 : 1 };
  stopRetry();
  retryTimer = setTimeout(
    () => {
      if (key === keyOf(activeContext())) void refreshMyPermissions();
    },
    Math.min(RETRY_FIRST_MS * 2 ** (failed.times - 1), RETRY_MAX_MS),
  );
};

/**
 * - `fresh`: the server answered, the store has its answer.
 * - `kept`: a failure that can pass. The store keeps the last permissions of the same person, on the
 *   same objects.
 * - `none`: no permissions.
 * - `late`: another read started, or the person or the objects changed. Nothing is written.
 */
export type PermissionRefresh = 'fresh' | 'kept' | 'none' | 'late';

/**
 * Every `can()` reads the store this writes: the permissions on the platform, on the active
 * workspace and on the active project, each one in one `CheckPermissions` call. Only what the page
 * shows depends on it: the server checks each call.
 */
export const refreshMyPermissions = async (): Promise<PermissionRefresh> => {
  const setPermissions = permissionsStore.getState().setPermissions;
  stopRetry();
  const read = ++lastRead;
  const readFor = activeContext();
  const key = keyOf(readFor);
  const isLate = () => read !== lastRead || key !== keyOf(activeContext());
  const empty = (): PermissionRefresh => {
    lastSyncedKey = null;
    heldKey = null;
    setPermissions({ scopes: [], readFor });
    return 'none';
  };
  // Nobody is signed in: no permission is the right answer, not a failure.
  if (!localStorage.getItem('userId')) {
    empty();
    return 'fresh';
  }

  const { workspaceId, projectId } = readFor;
  const objects = [
    platformRef,
    ...(workspaceId ? [workspaceRef(workspaceId)] : []),
    ...(projectId ? [projectRef(projectId)] : []),
  ];
  try {
    const scopes = await Promise.all(objects.map(scopeOf));
    if (isLate()) return 'late';
    const everyUser: EffectiveScope = {
      scope: SCOPE_OF.platform,
      scopeId: '',
      access: { kind: 'restricted', permissions: [...EVERY_USER] },
    };
    heldKey = key;
    lastSyncedKey = key;
    failed = { key, times: 0 };
    setPermissions({ scopes: [...scopes, everyUser], readFor });
    return 'fresh';
  } catch (error) {
    if (isLate()) return 'late';
    const canPass = ScyllaError.from(error).isTransient();
    if (canPass) retryLater(key);
    if (heldKey !== key || !canPass) return empty();
    // The next change of page reads them again, before the delay ends.
    lastSyncedKey = null;
    return 'kept';
  }
};

/**
 * For the shell, when the active workspace, the project or the page changes. Reads only for a new
 * key, or when the last read failed.
 */
export const syncMyPermissions = (workspaceId: string | null, projectId: string | null): void => {
  const key = keyOf({ workspaceId, projectId });
  if (lastSyncedKey === key) return;

  lastSyncedKey = key;
  void refreshMyPermissions();
};

/** For tests and sign-out. */
export const resetPermissionSync = (): void => {
  stopRetry();
  failed = { key: '', times: 0 };
  lastSyncedKey = null;
  heldKey = null;
  lastRead += 1;
};

/** The role change worked, its effect on the own permissions did not come: one toast for many roles. */
const refreshAfterChange = async (): Promise<void> => {
  const refresh = await refreshMyPermissions();
  if (refresh === 'fresh' || refresh === 'late') return;
  toast.warning(t(accessMessages.permissionsNotRefreshed), { id: 'permissions-not-refreshed' });
};

/** A role change can change what the caller may do: its permissions reload too. */
const afterAccessChange = (object: ObjectRef) => {
  void getQueryClient().invalidateQueries({ queryKey: ACCESS_QUERY_KEY(object) });
  void getQueryClient().invalidateQueries({ queryKey: [MEMBERS_QUERY_ROOT] });
  void refreshAfterChange();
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
