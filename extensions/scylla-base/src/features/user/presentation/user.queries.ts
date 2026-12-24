import { getQueryClient, mutationOptions, queryOptions, getModuleDomain } from '@scylla/core-sdk';
import { Permission, authorizationReady, can } from '@platform/authz';
import { userState } from '@platform/user-state';
import { i18n } from '@lingui/core';
import { toast } from '@scylla/ui/utils';
import { leaveSession } from '@base/features/login';
import { refusalOf } from '@shared/utils/scylla-error.ts';
import { ToastMessages } from '@shared/utils/toast-messages.ts';
import type {
  CreateUserInput,
  UpdateAvatarInput,
  UpdateUserInput,
  UserEntity,
} from '../domain/entities/user.entity.ts';
import type { UserSessionEntity } from '../domain/entities/user-session.entity.ts';
import type { UserModule } from '../user.module.ts';

const repository = () => getModuleDomain<typeof UserModule.domain>('user').userRepository;

export const USERS_QUERY_KEY = () => ['users'] as const;
export const USER_QUERY_KEY = (userId?: string) => ['user', userId] as const;
export const ME_QUERY_KEY = () => ['me'] as const;
export const USER_SESSIONS_QUERY_KEY = (userId?: string) => ['user-sessions', userId] as const;
export const SIGN_IN_METHODS_OF_USER_QUERY_KEY = () => ['me', 'sign-in-methods'] as const;

export const userQueries = {
  /** Checks `LIST_USERS` itself (used outside this module's route guard). An empty list can mean "not allowed": see `canListUsers`. */
  list: (options: { enabled?: boolean } = {}) =>
    queryOptions({
      queryKey: USERS_QUERY_KEY(),
      queryFn: () => repository().getAll(),
      enabled: (options.enabled ?? true) && canListUsers(),
    }),

  /**
   * The first users whose name, handle or email holds `text`. Checks `LIST_USERS` itself. A new
   * text stops the call of the old one, and the old results stay until the new ones come.
   */
  search: (text: string, limit: number, options: { enabled?: boolean } = {}) =>
    queryOptions<UserEntity[]>({
      queryKey: [...USERS_QUERY_KEY(), 'search', text, limit] as const,
      queryFn: ({ signal }) => repository().search(text, limit, signal),
      enabled: (options.enabled ?? true) && canListUsers(),
      placeholderData: previous => previous,
      staleTime: 10_000,
    }),

  /** Checks for itself: the own id, or `READ_USER`. */
  byId: (userId?: string, options: { enabled?: boolean } = {}) =>
    queryOptions({
      queryKey: USER_QUERY_KEY(userId),
      queryFn: () => {
        if (!userId) throw new Error('User ID is required');
        return repository().getById(userId);
      },
      enabled: !!userId && (options.enabled ?? true) && canReadUser(userId),
    }),

  /** The account of the session. Needs no permission. */
  me: () =>
    queryOptions({
      queryKey: ME_QUERY_KEY(),
      queryFn: () => repository().getMe(),
    }),

  /** The sessions of a user. Checks for itself: the own id, or `READ_USER`. */
  sessions: (userId?: string, options: { enabled?: boolean } = {}) =>
    queryOptions({
      queryKey: USER_SESSIONS_QUERY_KEY(userId),
      queryFn: () => {
        if (!userId) throw new Error('User ID is required');
        return repository().listSessions(userId);
      },
      enabled: !!userId && (options.enabled ?? true) && canReadUser(userId),
    }),
};

/** The ways the user of the session signs in. Needs no permission. */
export const myIdentityQueries = {
  signInMethods: () =>
    queryOptions({
      queryKey: SIGN_IN_METHODS_OF_USER_QUERY_KEY(),
      queryFn: () => repository().listSignInMethods(),
    }),
};

export const canListUsers = (): boolean => authorizationReady() && can(Permission.LIST_USERS);

/**
 * The backend lets a user read the own account with no grant. The own id is the one of the
 * session (`openSession` writes it); the account page reads the same id through `me`.
 */
const canReadUser = (userId: string): boolean =>
  userId === localStorage.getItem('userId') || can(Permission.READ_USER);

/** Every read that shows this user: its page, the directory and the account of the session. */
const invalidateUser = (userId: string) => {
  const client = getQueryClient();
  return Promise.all(
    [USER_QUERY_KEY(userId), USERS_QUERY_KEY(), ME_QUERY_KEY()].map(queryKey =>
      client.invalidateQueries({ queryKey }),
    ),
  );
};

const invalidateSessions = (userId: string) =>
  getQueryClient().invalidateQueries({ queryKey: USER_SESSIONS_QUERY_KEY(userId) });

export const userMutations = {
  create: () =>
    mutationOptions({
      mutationFn: (input: CreateUserInput) => repository().create(input),
      onSuccess: () => {
        toast.success(i18n._(ToastMessages.USER_CREATE));
        return getQueryClient().invalidateQueries({ queryKey: USERS_QUERY_KEY() });
      },
    }),

  /** Send the changed fields only. */
  update: () =>
    mutationOptions({
      mutationFn: (input: UpdateUserInput) => repository().update(input),
      onSuccess: (_result, input) => {
        toast.success(i18n._(ToastMessages.USER_UPDATE));
        return invalidateUser(input.id);
      },
    }),

  /** The photo or the color of the initials of the own account. The avatar shows the change. */
  updateAvatar: () =>
    mutationOptions({
      mutationFn: (input: UpdateAvatarInput) => repository().updateAvatar(input),
      onSuccess: user => {
        getQueryClient().setQueryData(ME_QUERY_KEY(), user);
        return invalidateUser(user.id);
      },
    }),

  /**
   * The photo of an identity replaces the avatar of the own account. The card shows a refusal
   * itself (NO_PICTURE, PICTURE_UNAVAILABLE).
   */
  importAvatar: () =>
    mutationOptions({
      mutationFn: ({ provider, subject }: { provider: string; subject: string }) =>
        repository().importAvatar(provider, subject),
      meta: { showsOwnError: true },
      onSuccess: user => {
        getQueryClient().setQueryData(ME_QUERY_KEY(), user);
        return invalidateUser(user.id);
      },
    }),

  remove: () =>
    mutationOptions({
      mutationFn: (userId: string) => repository().delete(userId),
      onSuccess: (_result, userId) => {
        toast.success(i18n._(ToastMessages.USER_DELETE));
        const client = getQueryClient();
        // Gone, not stale: a refetch would only answer NOT_FOUND.
        client.removeQueries({ queryKey: USER_QUERY_KEY(userId), exact: true });
        client.removeQueries({ queryKey: USER_SESSIONS_QUERY_KEY(userId), exact: true });
        return client.invalidateQueries({ queryKey: USERS_QUERY_KEY() });
      },
    }),

  setActive: () =>
    mutationOptions({
      mutationFn: ({ userId, isActive }: { userId: string; isActive: boolean }) =>
        repository().setActive(userId, isActive),
      // A deactivation signs the user out everywhere.
      onSuccess: user => Promise.all([invalidateUser(user.id), invalidateSessions(user.id)]),
    }),

  /**
   * The refusal of a wrong current password: the page shows it under the field, as data. A first
   * password is a new way to sign in.
   */
  changePassword: () =>
    mutationOptions({
      mutationFn: async ({
        currentPassword,
        newPassword,
      }: {
        currentPassword: string;
        newPassword: string;
      }) => refusalOf(repository().changePassword(currentPassword, newPassword)),
      onSuccess: refusal =>
        refusal === null
          ? getQueryClient().invalidateQueries({ queryKey: SIGN_IN_METHODS_OF_USER_QUERY_KEY() })
          : undefined,
    }),

  sendPasswordReset: () =>
    mutationOptions({
      mutationFn: (userId: string) => repository().sendPasswordReset(userId),
    }),

  revokeSessions: () =>
    mutationOptions({
      mutationFn: (userId: string) => repository().revokeSessions(userId),
      onSuccess: (_count, userId) => invalidateSessions(userId),
    }),

  /** The revocation of the current session signs out here: the page can be gone by then. */
  revokeSession: () =>
    mutationOptions({
      mutationFn: ({ userId, sessionId }: { userId: string; sessionId: string }) =>
        repository().revokeSession(userId, sessionId),
      onSuccess: async (_result, { userId, sessionId }) => {
        const sessions = getQueryClient().getQueryData<UserSessionEntity[]>(
          USER_SESSIONS_QUERY_KEY(userId),
        );
        if (sessions?.some(session => session.id === sessionId && session.current)) {
          await leaveSession();
        } else {
          await invalidateSessions(userId);
        }
      },
    }),

  /**
   * The refusal (wrong password, workspaces to hand over) is data: the dialog shows it. The
   * sign-out is here, not in the caller: it must run also when the page is already gone.
   */
  deleteAccount: () =>
    mutationOptions({
      mutationFn: async (password: string) => refusalOf(repository().deleteAccount(password)),
      onSuccess: (refusal: string | null) => {
        if (refusal !== null) return undefined;
        userState.forget();
        return leaveSession();
      },
    }),

  /**
   * A copy of the data of the own account. A mutation, not a query: the user asks for it, and
   * the cache does not keep the copy after the page.
   */
  exportAccountData: () =>
    mutationOptions({
      mutationFn: () => repository().exportAccountData(),
    }),

  /** The refusal (wrong password, too soon) is data: the dialog shows it. */
  requestEmailChange: () =>
    mutationOptions({
      mutationFn: ({ newEmail, password }: { newEmail: string; password: string }) =>
        refusalOf(repository().requestEmailChange(newEmail.trim(), password)),
    }),

  confirmEmailChange: () =>
    mutationOptions({
      mutationFn: (token: string) => repository().confirmEmailChange(token),
      onSuccess: user => invalidateUser(user.id),
    }),

  unlinkIdentity: () =>
    mutationOptions({
      mutationFn: ({ provider, subject }: { provider: string; subject: string }) =>
        repository().unlinkIdentity(provider, subject),
      onSuccess: () =>
        getQueryClient().invalidateQueries({ queryKey: SIGN_IN_METHODS_OF_USER_QUERY_KEY() }),
    }),

  setInstanceAdmin: () =>
    mutationOptions({
      mutationFn: ({ userId, admin }: { userId: string; admin: boolean }) =>
        repository().setInstanceAdmin(userId, admin),
      onSuccess: (_result, { userId }) => invalidateUser(userId),
    }),
};
