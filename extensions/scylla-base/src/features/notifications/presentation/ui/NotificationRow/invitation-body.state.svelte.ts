import { createMutation, holdsLeave } from '@scylla/core-sdk';
import { invitationMutations, openJoinedWorkspace } from '@base/features/invitation';
import { errorTextOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { refreshNotifications } from '../../notifications.queries.ts';

/** Why the server refused an answer: `other-email` keeps the row, and `gone` refreshes the list. */
export type InvitationRefusal = 'other-email' | 'gone' | 'failed';

const refusalOf = (thrown: unknown): InvitationRefusal => {
  const error = ScyllaError.from(thrown);
  if (error.reason === 'INVITATION_FOR_ANOTHER_EMAIL') return 'other-email';
  return error.code === 'NOT_FOUND' ? 'gone' : 'failed';
};

/** Construct it during component initialisation: `createMutation` needs an owner. */
export class InvitationBodyState {
  private readonly acceptCall = createMutation(() => ({
    ...invitationMutations.acceptById(),
    onSuccess: async (workspaceId: string) => {
      await openJoinedWorkspace(workspaceId);
      this.onJoined();
      await refreshNotifications();
    },
    onError: (error: Error) => this.settle(error),
  }));

  private readonly declineCall = createMutation(() => ({
    ...invitationMutations.decline(),
    onSuccess: refreshNotifications,
    onError: (error: Error) => this.settle(error),
  }));

  public refusal = $state<InvitationRefusal | null>(null);
  /** The reason of a `failed` answer: the call shows its own error, so it gets no toast. */
  public failure = $state<string | undefined>();

  constructor(private readonly onJoined: () => void) {}

  get accepting(): boolean {
    return this.acceptCall.isPending;
  }

  get declining(): boolean {
    return this.declineCall.isPending;
  }

  /**
   * The answer opens the workspace, which closes the open page with its draft. The page is asked
   * first: when the person stays, the invitation has no answer yet.
   */
  accept = (invitationId: string): void => {
    const send = () => {
      this.reset();
      this.acceptCall.mutate(invitationId);
    };
    if (!holdsLeave(send)) send();
  };

  decline = (invitationId: string): void => {
    this.reset();
    this.declineCall.mutate(invitationId);
  };

  private reset(): void {
    this.refusal = null;
    this.failure = undefined;
  }

  private settle(error: unknown): void {
    this.refusal = refusalOf(error);
    this.failure = this.refusal === 'failed' ? errorTextOf(error) : undefined;
    if (this.refusal === 'gone') void refreshNotifications();
  }
}
