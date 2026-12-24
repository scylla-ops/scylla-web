import { i18n } from '@lingui/core';
import { can, Permission } from '@platform/authz';
import { createResourceError, scyllaNavigate } from '@platform/context';
import { createMutation, createQuery, isRetrying } from '@scylla/core-sdk';
import { t } from '@scylla/ui/i18n';
import { toast } from '@scylla/ui/utils';
import { isLoadFailed, titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
import type { PasswordResetDelivery } from '@base/features/login';
import {
  profileChanges,
  type ProfileValues,
} from '@base/features/user/presentation/presenters/profile-form.presenter.ts';
import { tellNoChanges } from '@shared/utils/no-changes.ts';
import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';
import { userMutations, userQueries } from '@base/features/user/presentation/user.queries.ts';

/**
 * The page of another user, for an administrator. The page needs READ_USER, and each action the
 * permission of its RPC, at system scope: a user is a system resource.
 */
export const createUserDetail = (userId: () => string | undefined) => {
  const meQuery = createQuery(() => userQueries.me());
  /** The own account has its own page: this one sends it there. */
  const isSelf = $derived(!!userId() && meQuery.data?.id === userId());

  /** The route has no permission (the own id must reach its redirect): the reads check it. */
  const canRead = $derived(can(Permission.READ_USER));

  const userQuery = createQuery(() => userQueries.byId(userId(), { enabled: !isSelf && canRead }));
  const user = $derived(userQuery.data);
  // The error of the page stays on screen while its new try runs. A refresh that fails keeps the user.
  const failed = $derived(isLoadFailed(userQuery));
  const sessionsQuery = createQuery(() =>
    userQueries.sessions(userId(), { enabled: !isSelf && canRead }),
  );

  const resourceError = createResourceError({
    error: () => userQuery.error,
    redirectTo: '..',
    notFoundMessage: t(userMessages.userNotFound),
  });

  const profileUpdate = createMutation(() => userMutations.update());
  const resetLink = createMutation(() => userMutations.sendPasswordReset());
  const sessionRevocation = createMutation(() => userMutations.revokeSessions());
  const oneSessionRevocation = createMutation(() => userMutations.revokeSession());
  const statusChange = createMutation(() => userMutations.setActive());
  const removal = createMutation(() => userMutations.remove());
  const adminChange = createMutation(() => userMutations.setInstanceAdmin());

  const canUpdate = $derived(can(Permission.UPDATE_USER));
  /** The backend asks for `createUser` at system scope to change an email. */
  const canEditEmail = $derived(canUpdate && can(Permission.CREATE_USER));
  const canDelete = $derived(can(Permission.DELETE_USER));
  const canChangeAdmin = $derived(can(Permission.MANAGE_INSTANCE_ADMINS));

  let confirmStatusChange = $state(false);
  let confirmDelete = $state(false);

  const resetLinkToast = (delivery: PasswordResetDelivery): string => {
    if (delivery === 'mail' && user?.email)
      return i18n._(userMessages.resetLinkSentByMail(user.email));
    if (delivery === 'server-log') return i18n._(userMessages.resetLinkInServerLog);
    return i18n._(userMessages.resetLinkMade);
  };

  return {
    get isSelf() {
      return isSelf;
    },
    /** The own id is not known yet: the page cannot tell self from other. */
    get resolvingSelf() {
      return meQuery.isLoading;
    },
    get user() {
      return user;
    },
    get isLoading() {
      return userQuery.isPending && userQuery.fetchStatus !== 'idle' && !failed;
    },
    get isError() {
      return failed;
    },
    get isRetrying() {
      return isRetrying(userQuery);
    },
    retry() {
      void userQuery.refetch();
    },
    get redirecting() {
      return resourceError.redirecting;
    },
    get sessions() {
      return sessionsQuery.data;
    },
    /** The sessions did not load. A refresh that fails keeps them. */
    get sessionsFailure() {
      return titledLoadFailureOf(sessionsQuery, userMessages.sessionsLoadError);
    },

    get canUpdate() {
      return canUpdate;
    },
    get canEditEmail() {
      return canEditEmail;
    },
    get canDelete() {
      return canDelete;
    },
    /** True while one of the security actions runs. */
    get isBusy() {
      return resetLink.isPending || statusChange.isPending || adminChange.isPending;
    },
    get canChangeAdmin() {
      return canChangeAdmin;
    },
    /** Makes the user an admin of the instance, or takes the right back. */
    toggleInstanceAdmin: () => {
      if (user) adminChange.mutate({ userId: user.id, admin: !user.instanceAdmin });
    },

    get isSavingProfile() {
      return profileUpdate.isPending;
    },
    saveProfile: (values: ProfileValues) => {
      if (!user) return;
      const changes = profileChanges(user, values, canEditEmail);
      if (changes) profileUpdate.mutate(changes);
      else tellNoChanges();
    },

    sendResetLink: () => {
      if (!user) return;
      resetLink.mutate(user.id, {
        onSuccess: delivery => toast.success(resetLinkToast(delivery)),
      });
    },
    get isRevokingSession() {
      return oneSessionRevocation.isPending;
    },
    revokeSession: (sessionId: string) => {
      if (user) oneSessionRevocation.mutate({ userId: user.id, sessionId });
    },
    get isRevokingSessions() {
      return sessionRevocation.isPending;
    },
    signOutEverywhere: () => {
      if (!user) return;
      sessionRevocation.mutate(user.id, {
        onSuccess: count => toast.success(i18n._(userMessages.sessionsRevoked(count))),
      });
    },

    get confirmStatusChange() {
      return confirmStatusChange;
    },
    askStatusChange: (open = true) => {
      confirmStatusChange = open;
    },
    /** Deactivates an active user, reactivates a deactivated one. */
    changeStatus: () => {
      if (!user) return;
      const isActive = !user.isActive;
      statusChange.mutate(
        { userId: user.id, isActive },
        {
          onSuccess: () =>
            toast.success(
              i18n._(isActive ? userMessages.accountReactivated : userMessages.accountDeactivated),
            ),
          // A refusal is toasted by the global handler: the dialog has nothing more to say.
          onSettled: () => (confirmStatusChange = false),
        },
      );
    },
    get isChangingStatus() {
      return statusChange.isPending;
    },

    get confirmDelete() {
      return confirmDelete;
    },
    askDelete: (open = true) => {
      confirmDelete = open;
    },
    remove: () => {
      if (!user) return;
      removal.mutate(user.id, {
        onSuccess: () => scyllaNavigate.navigate('..'),
        onSettled: () => (confirmDelete = false),
      });
    },
    get isRemoving() {
      return removal.isPending;
    },
  };
};

export type UserDetail = ReturnType<typeof createUserDetail>;
