import { createMutation, createQuery, getModuleDomain } from '@scylla/core-sdk';
import type { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { LoginModule } from '@base/features/login/login.module.ts';
import { loginQueries } from '../../login.queries.ts';
import { resendOutcomeOf, type ResendOutcome } from '../../mappers/resend-outcome.mapper.ts';
import { knownAddress } from '../known-address.state.svelte.ts';

interface ResendRequest {
  email: string;
  /** The person typed the email in this component: the sign-in page can then fill it in. */
  typed: boolean;
}

/** An answer of the server to a request of a new link. */
export interface ResendAnswer {
  outcome: ResendOutcome;
  email: string;
  /** The number of answers up to this one: two equal answers are two results. */
  count: number;
}

/** Construct it during component initialisation: `createMutation` needs an owner. */
export class ResendVerificationState {
  private readonly repository = getModuleDomain<typeof LoginModule.domain>('login').loginRepository;

  private readonly methods = createQuery(() => loginQueries.signInMethods());

  #answer = $state.raw<ResendAnswer>();
  private answers = 0;

  /** The rate limit is the page's own state: its text is in the language of the page. */
  private readonly mutation = createMutation<ResendOutcome, ScyllaError, ResendRequest>(() => ({
    mutationFn: ({ email }: ResendRequest) =>
      resendOutcomeOf(this.repository.resendVerificationEmail(email.trim())),
    onSuccess: (outcome, { email, typed }) => {
      this.#answer = { outcome, email: email.trim(), count: ++this.answers };
      if (outcome === 'sent' && typed) knownAddress.remember(email);
    },
    // The global handler toasts the reason.
    onError: () => this.forget(),
  }));

  /** The address that the mails come from: empty until the server tells it. */
  get sender(): string {
    return this.methods.data?.mailSender ?? '';
  }

  get isPending(): boolean {
    return this.mutation.isPending;
  }

  /** The last answer. It stays while the next call runs, and goes when this call fails. */
  get answer(): ResendAnswer | undefined {
    return this.#answer;
  }

  /** The server took the request. The answer does not tell whether the account exists. */
  get isSent(): boolean {
    return this.mutation.data === 'sent';
  }

  /** Too many requests for this email or from this address. */
  get isLimited(): boolean {
    return this.mutation.data === 'limited';
  }

  forget = (): void => {
    this.#answer = undefined;
  };

  /** Sends the link to the email that the page knows. */
  send = (email: string): void => {
    this.mutation.mutate({ email, typed: false });
  };

  /** Sends the link to the email of the form. */
  sendTyped = (email: string): void => {
    this.mutation.mutate({ email, typed: true });
  };
}
