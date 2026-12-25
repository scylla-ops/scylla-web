import { createMutation, getModuleDomain } from '@scylla/core-sdk';
import { navigateTo } from '@platform/context';
import { toast } from '@scylla/ui/utils';
import type { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { LogoMarkState } from '@shared/presentation/ui/layout/LogoMark/logo-mark.ts';
import type { LoginModule } from '@base/features/login/login.module.ts';
import { returnPathOf } from '../mappers/return-path.mapper.ts';
import { signInOutcomeOf, type SignInOutcome } from '../mappers/sign-in-outcome.mapper.ts';
import { arrival } from './ArrivalOverlay/arrival.state.svelte.ts';
import { knownAddress } from './known-address.state.svelte.ts';

export interface Credentials {
  /** An email or a username. */
  identifier: string;
  password: string;
}

/** The last refusal of the server. The page treats each reason in the same way. */
export interface SignInRefusal {
  /** The email or the username of the refused sign-in. */
  identifier: string;
  /** The number of refusals up to this one. */
  count: number;
  /** The first refusal in a row for this identifier. */
  since: number;
}

/** Construct it during component initialisation: `createMutation` needs an owner. */
export class LoginState {
  private readonly repository = getModuleDomain<typeof LoginModule.domain>('login')
    .loginRepository;

  #refusal = $state.raw<SignInRefusal>();
  private refusals = 0;
  #submitted = $state(false);

  /** A refusal is the page's own state, not a toast. */
  private readonly mutation = createMutation<SignInOutcome, ScyllaError, Credentials>(() => ({
    mutationFn: ({ identifier, password }: Credentials) =>
      signInOutcomeOf(this.repository.login(identifier, password)),
    // The return path of `loginPath`, else `/`, which redirects to an workspace.
    // `replace` keeps this page out of the history. The arrival opens it when the panel covers
    // the screen.
    onSuccess: (outcome, { identifier }) => {
      if (outcome !== 'signed-in') {
        this.refuse(identifier.trim());
        return;
      }
      knownAddress.forget();
      arrival.begin(() => navigateTo(returnPathOf(window.location.hash) ?? '/', { replace: true }));
    },
    // The global handler toasts. The refusal is about an older answer.
    onError: () => {
      this.#refusal = undefined;
    },
  }));

  private refuse(identifier: string): void {
    const count = ++this.refusals;
    const last = this.#refusal;
    const since = last?.identifier === identifier ? last.since : count;
    this.#refusal = { identifier, count, since };
  }

  /** The server opened a session. */
  private get signedIn(): boolean {
    return this.mutation.isSuccess && this.mutation.data === 'signed-in';
  }

  /** From the submit until the redirect: the form stays disabled. */
  get isPending(): boolean {
    return this.mutation.isPending || this.signedIn;
  }

  /** It stays while the next sign-in runs, and after its success, until the app opens. */
  get refusal(): SignInRefusal | undefined {
    return this.#refusal;
  }

  /** From the first submit: the parts above the button must not move at the answer. */
  get isSubmitted(): boolean {
    return this.#submitted;
  }

  /**
   * The dots of the mark of the panel: grey while the request runs or the tab leaves for a
   * provider, lit once the request succeeds.
   */
  get mark(): LogoMarkState {
    if (this.signedIn) return 'lit';
    return this.mutation.isPending || arrival.leaving ? 'waiting' : 'idle';
  }

  /** The panel closes over the form. */
  get isLeaving(): boolean {
    return arrival.formLeaves;
  }

  submit = (identifier: string, password: string): void => {
    // The toasts are in the frame of the app: an old refusal would stay after the sign-in.
    toast.dismiss();
    this.#submitted = true;
    this.mutation.mutate({ identifier, password });
  };
}
