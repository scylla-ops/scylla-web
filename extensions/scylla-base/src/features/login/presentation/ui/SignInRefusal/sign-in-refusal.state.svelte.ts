import type { SignInRefusal } from '../login.state.svelte.ts';
import {
  ResendVerificationState,
  type ResendAnswer,
} from '../ResendVerification/resend-verification.state.svelte.ts';

/**
 * The new link of a refused sign-in. The email field and the result are about one identifier: they
 * go with a refusal of another one. Construct it during component initialisation.
 */
export class SignInRefusalState {
  private readonly link = new ResendVerificationState();

  /** `since` of the refusals that the email field is for, and that the last request is for. */
  #askedFor = $state<number>();
  #sentFor = $state<number>();

  /** `refusal` gives nothing while the part closes. */
  constructor(private readonly refusal: () => SignInRefusal | undefined) {}

  /** The sign-in had a username: the person types the email. */
  get asksEmail(): boolean {
    return this.#askedFor !== undefined && this.#askedFor === this.refusal()?.since;
  }

  get answer(): ResendAnswer | undefined {
    return this.#sentFor === this.refusal()?.since ? this.link.answer : undefined;
  }

  get isPending(): boolean {
    return this.link.isPending;
  }

  get sender(): string {
    return this.link.sender;
  }

  /** The button: sends the link to the email of the sign-in, or opens the email field. */
  requestLink = (): void => {
    const refusal = this.refusal();
    if (!refusal) return;
    const { identifier, since } = refusal;
    if (!identifier.includes('@')) {
      this.#askedFor = since;
      return;
    }
    this.startRequest(since);
    this.link.send(identifier);
  };

  /** Sends the link to the email of the field. */
  sendTyped = (email: string): void => {
    const refusal = this.refusal();
    if (!refusal) return;
    this.startRequest(refusal.since);
    this.link.sendTyped(email);
  };

  /** The answer about another identifier must not show while this request runs. */
  private startRequest(since: number): void {
    if (this.#sentFor !== since) this.link.forget();
    this.#sentFor = since;
  }
}
