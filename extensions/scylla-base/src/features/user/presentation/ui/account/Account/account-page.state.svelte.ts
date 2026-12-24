import { i18n } from '@lingui/core';
import { createMutation, createQuery, isRetrying } from '@scylla/core-sdk';
import { toast } from '@scylla/ui/utils';
import {
  profileChanges,
  type ProfileValues,
} from '@base/features/user/presentation/presenters/profile-form.presenter.ts';
import { tellNoChanges } from '@shared/utils/no-changes.ts';
import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';
import { loadFailureOf, titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
import {
  myIdentityQueries,
  userMutations,
  userQueries,
} from '@base/features/user/presentation/user.queries.ts';

/**
 * The account of the session: its own profile, password, sessions, grants and deletion. Every
 * call is on the own id, which needs no grant.
 */
export const createAccountPage = () => {
  const meQuery = createQuery(() => userQueries.me());
  const me = $derived(meQuery.data);
  // The error of the page stays on screen while its new try runs.
  const retrying = $derived(isRetrying(meQuery));
  const sessionsQuery = createQuery(() => userQueries.sessions(me?.id));
  const signInMethods = createQuery(() => myIdentityQueries.signInMethods());
  // An account made with a provider has no password: its first one needs no current password.
  const hasPassword = $derived(signInMethods.data?.hasPassword);
  const signInMethodsFailure = $derived(
    loadFailureOf(signInMethods, userMessages.passwordUnknown),
  );
  const systemRole = $derived(me?.instanceAdmin ? i18n._(userMessages.instanceAdmin) : undefined);

  const profileUpdate = createMutation(() => userMutations.update());
  const passwordChange = createMutation(() => userMutations.changePassword());
  const sessionRevocation = createMutation(() => userMutations.revokeSessions());
  const oneSessionRevocation = createMutation(() => userMutations.revokeSession());
  const accountDeletion = createMutation(() => userMutations.deleteAccount());

  /** Bumped after a change of password, to empty the form. */
  let passwordForm = $state(0);
  let deleteOpen = $state(false);

  return {
    get me() {
      return me;
    },
    get isLoading() {
      return meQuery.isLoading && !retrying;
    },
    get isRetrying() {
      return retrying;
    },
    retry() {
      void meQuery.refetch();
    },
    /** The role of the first system grant, for the identity card. */
    get systemRole() {
      return systemRole;
    },

    get isSavingProfile() {
      return profileUpdate.isPending;
    },
    /** The email is the administrator's: it is never sent from here. */
    saveProfile: (values: ProfileValues) => {
      if (!me) return;
      const changes = profileChanges(me, values, false);
      if (changes) profileUpdate.mutate(changes);
      else tellNoChanges();
    },

    get passwordForm() {
      return passwordForm;
    },
    /** `undefined` until the server tells: no form then, it could ask for a password that is not there. */
    get hasPassword() {
      return hasPassword;
    },
    get signInMethodsFailure() {
      return signInMethodsFailure;
    },
    get isChangingPassword() {
      return passwordChange.isPending;
    },
    /** The message of the server for a wrong current password. */
    get passwordRefusal() {
      return passwordChange.data ?? undefined;
    },
    changePassword: (currentPassword: string, newPassword: string) => {
      const done = hasPassword ? userMessages.passwordChanged : userMessages.passwordSet;
      passwordChange.mutate(
        { currentPassword, newPassword },
        {
          onSuccess: refusal => {
            if (refusal !== null) return;
            toast.success(i18n._(done));
            passwordForm += 1;
          },
        },
      );
    },

    get sessions() {
      return sessionsQuery.data;
    },
    /** The sessions did not load. A refresh that fails keeps them. */
    get sessionsFailure() {
      return titledLoadFailureOf(sessionsQuery, userMessages.sessionsLoadError);
    },
    get isRevokingSession() {
      return oneSessionRevocation.isPending;
    },
    revokeSession: (sessionId: string) => {
      if (me) oneSessionRevocation.mutate({ userId: me.id, sessionId });
    },
    get isRevokingSessions() {
      return sessionRevocation.isPending;
    },
    signOutOtherSessions: () => {
      if (!me) return;
      sessionRevocation.mutate(me.id, {
        onSuccess: count => toast.success(i18n._(userMessages.sessionsRevoked(count))),
      });
    },

    get deleteOpen() {
      return deleteOpen;
    },
    get isDeletingAccount() {
      return accountDeletion.isPending;
    },
    /** The message of the server: a wrong password, or the workspaces to hand over first. */
    get deleteRefusal() {
      return accountDeletion.data ?? undefined;
    },
    openDelete: () => {
      accountDeletion.reset();
      deleteOpen = true;
    },
    closeDelete: () => {
      deleteOpen = false;
    },
    /** On success the mutation signs out: see `userMutations.deleteAccount`. */
    deleteAccount: (password: string) => accountDeletion.mutate(password),
  };
};

export type AccountPage = ReturnType<typeof createAccountPage>;
