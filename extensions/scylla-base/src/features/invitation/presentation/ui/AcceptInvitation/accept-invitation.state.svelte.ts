import { createMutation, getModuleDomain } from '@scylla/core-sdk';
import { hasSession, loginPath, signUpSourceOf, withSignUpSource } from '@base/features/login';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { InvitationModule } from '../../../invitation.module.ts';
import { openInvitedWorkspace, openJoinedWorkspace } from '../../open-joined-workspace.ts';

/** A used, expired or unknown link, or a link for another email. */
const REFUSALS = new Set(['FAILED_PRECONDITION', 'NOT_FOUND', 'INVALID_ARGUMENT']);

export type AcceptStep = 'checking' | 'signed-out' | 'accepting' | 'invalid-link';

/**
 * The token of the link, from the fragment (`#token=…`), which the server never receives. It
 * leaves the address bar at once. `signed-up`: the sign-up page sent the person here, and the
 * sign-up of a new account accepts the invitation itself.
 */
const takeLink = (): { token: string | null; signedUp: boolean } => {
  const { hash, pathname, search } = window.location;
  if (!hash) return { token: null, signedUp: false };
  history.replaceState(history.state, '', pathname + search);
  const params = new URLSearchParams(hash.slice(1));
  return { token: params.get('token') || null, signedUp: params.has('signed-up') };
};

/** Construct it during component initialisation: `createMutation` needs an owner. */
export class AcceptInvitationState {
  private readonly repository =
    getModuleDomain<typeof InvitationModule.domain>('invitation').invitationRepository;

  private readonly link = takeLink();
  private readonly token = this.link.token;
  /** The button of the public site that brought the person (`?from=…`): the links keep it. */
  private readonly source = signUpSourceOf(window.location.search);
  private signedIn = $state<boolean | null>(null);

  /** The refusal is the page's own state: it must not reach the global error toast. */
  private readonly mutation = createMutation<string | null, ScyllaError, string>(() => ({
    mutationFn: async (token: string) => {
      let workspaceId: string;
      try {
        workspaceId = await this.repository.accept(token);
      } catch (error) {
        const refusal = ScyllaError.from(error);
        if (!REFUSALS.has(refusal.code)) throw error;
        if (this.link.signedUp && (await openInvitedWorkspace())) return null;
        return refusal.userMessage();
      }
      await openJoinedWorkspace(workspaceId);
      return null;
    },
  }));

  get step(): AcceptStep {
    if (!this.token) return 'invalid-link';
    if (this.signedIn === null) return 'checking';
    if (!this.signedIn) return 'signed-out';
    if (this.mutation.isError || (this.mutation.isSuccess && this.mutation.data !== null))
      return 'invalid-link';
    return 'accepting';
  }

  /** The sign-in page alone, for a link that is not valid. */
  get loginHref(): string {
    return withSignUpSource('/login', this.source);
  }

  /** The sign-in page, then back here with the same link. */
  get signInHref(): string {
    const signedUp = this.link.signedUp ? '&signed-up=1' : '';
    const back = `/accept-invitation#token=${encodeURIComponent(this.token ?? '')}${signedUp}`;
    return withSignUpSource(loginPath(back), this.source);
  }

  /** The sign-up page, with the invitation: the new account joins the workspace. */
  get signUpHref(): string {
    const page = `/sign-up#invitation=${encodeURIComponent(this.token ?? '')}`;
    return withSignUpSource(page, this.source);
  }

  /** Checks the session, then accepts the link one time. */
  start = async (): Promise<void> => {
    if (!this.token) return;
    this.signedIn = await hasSession().catch(() => false);
    if (this.signedIn && this.mutation.isIdle) this.mutation.mutate(this.token);
  };
}
