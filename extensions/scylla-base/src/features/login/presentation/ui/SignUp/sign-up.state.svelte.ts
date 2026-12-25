import type { MessageDescriptor } from '@lingui/core';
import { createMutation, createQuery, getModuleDomain, getQueryClient } from '@scylla/core-sdk';
import {
  LEGAL_INFO_QUERY_KEY,
  legalQueries,
  termsToAccept,
  type LegalDocument,
} from '@platform/legal';
import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
import { navigateTo } from '@platform/context';
import { toast } from '@scylla/ui/utils';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { SignUpInput } from '@base/features/login/domain/repository/login.repository.ts';
import type { SignInProvider } from '@base/features/login/domain/structs/sign-in-methods.struct.ts';
import type { LoginModule } from '@base/features/login/login.module.ts';
import { loginQueries } from '../../login.queries.ts';
import { takeFromFragment } from '../../mappers/fragment-token.mapper.ts';
import { loginPath } from '../../mappers/return-path.mapper.ts';
import { signUpSourceOf, withSignUpSource } from '../../mappers/sign-up-source.mapper.ts';
import { signInOutcomeOf } from '../../mappers/sign-in-outcome.mapper.ts';
import { termsRefusalOf, type TermsRefusal } from '../../mappers/terms-refusal.mapper.ts';
import { signUpMessages } from '../../messages/sign-up.messages.ts';
import { termsMessages } from '../../messages/terms.messages.ts';
import { termsLinks, type TermsLinks } from '../../presenters/linked-text.presenter.ts';
import { arrival } from '../ArrivalOverlay/arrival.state.svelte.ts';
import { knownAddress } from '../known-address.state.svelte.ts';

/**
 * The end of a sign-up: a mail waits for the person (`sent`), the account of an invitation has its
 * session (`signed-in`), or it has none and the person signs in (`ready`, or `refused` when the
 * server does not accept the password of the form).
 */
type SignUpEnd = 'sent' | 'signed-in' | 'ready' | 'refused';

type SignUpResult = { end: SignUpEnd; email: string } | { refusal: TermsRefusal };

/** Construct it during component initialisation: `createMutation` needs an owner. */
export class SignUpState {
  private readonly repository = getModuleDomain<typeof LoginModule.domain>('login').loginRepository;

  /** The token of an invitation link: `/sign-up#invitation=…`. */
  private readonly invitationToken = takeFromFragment('invitation') ?? '';

  /** The button of the public site that brought the person (`?from=…`). It stays in the address. */
  readonly source = signUpSourceOf(window.location.search);

  private readonly legal = createQuery(() => legalQueries.info());
  private readonly methods = createQuery(() => loginQueries.signInMethods());

  #acceptedTerms = $state(false);

  /** The server refused the version of the terms: they changed while the person filled in the form. */
  termsRefusal = $state<TermsRefusal | null>(null);

  #done = $state<{ end: SignUpEnd; email: string } | null>(null);

  private readonly mutation = createMutation<SignUpResult, ScyllaError, SignUpInput>(() => ({
    // A refusal of the terms shows under the box. Another error: the global handler toasts,
    // with the text of the refusal code.
    mutationFn: async (input: SignUpInput) => {
      const refusal = await termsRefusalOf(this.repository.signUp(input));
      if (refusal) return { refusal };
      return { end: await this.endOf(input), email: input.email };
    },
    onSuccess: result => {
      if ('end' in result) {
        this.#done = result;
        if (result.end === 'signed-in') {
          knownAddress.forget();
          arrival.begin(() => navigateTo(this.joinedPath, { replace: true }));
        } else {
          knownAddress.remember(result.email);
        }
        return;
      }
      this.#acceptedTerms = false;
      this.termsRefusal = result.refusal;
      void getQueryClient().invalidateQueries({ queryKey: LEGAL_INFO_QUERY_KEY() });
    },
    // The variables of the call hold the password: they end with it.
    onSettled: (): void => this.mutation.reset(),
    gcTime: 0,
  }));

  /**
   * The sign-up of an invitation makes an active account and sends no mail: the values of the form
   * open its session. A failed sign-in is no error of the page: the person signs in. The server
   * answers the same for an email that has an account, and changes nothing in it: only this case
   * refuses the password.
   */
  private async endOf({ email, password, invitationToken }: SignUpInput): Promise<SignUpEnd> {
    if (!invitationToken) return 'sent';
    try {
      const outcome = await signInOutcomeOf(this.repository.login(email, password));
      return outcome === 'signed-in' ? 'signed-in' : 'sent';
    } catch (error) {
      return ScyllaError.from(error).code === 'INVALID_CREDENTIALS' ? 'refused' : 'ready';
    }
  }

  /** The page of the invitation, which accepts it. */
  private get invitationPath(): string {
    return `/accept-invitation#token=${encodeURIComponent(this.invitationToken)}`;
  }

  /** The page of the invitation, which opens the workspace that the new account joined. */
  private get joinedPath(): string {
    return `${this.invitationPath}&signed-up=1`;
  }

  /**
   * The page after the sign-in with a provider. The server accepts the invitation during the
   * sign-up in `invite_only` only. In `open`, the page accepts it, and must show a refusal.
   */
  get returnPath(): string {
    if (!this.invitationToken) return '/';
    return this.methods.data?.signUpMode === 'invite_only' ? this.joinedPath : this.invitationPath;
  }

  /** The providers that can make an account: none while the sign-up mode of the server is not known. */
  get providers(): readonly SignInProvider[] {
    const { data } = this.methods;
    const accepts =
      data?.signUpMode === 'open' ||
      (data?.signUpMode === 'invite_only' && this.invitationToken !== '');
    return accepts ? data.providers : [];
  }

  /** The legal settings did not load: nobody knows whether the terms need an acceptance. */
  get failure() {
    return titledLoadFailureOf(this.legal, termsMessages.loadError);
  }

  /** The terms that the person must accept, or `undefined`: no box. */
  get terms(): LegalDocument | undefined {
    return termsToAccept(this.legal.data);
  }

  get links(): TermsLinks {
    return termsLinks(this.legal.data);
  }

  /** The box of the terms. A tick removes the refusal. */
  get acceptedTerms(): boolean {
    return this.#acceptedTerms;
  }

  set acceptedTerms(value: boolean) {
    this.#acceptedTerms = value;
    if (value) this.termsRefusal = null;
  }

  /** The form can go: the person ticked the box, or the terms need no acceptance. */
  get termsAnswered(): boolean {
    if (this.failure) return false;
    return !this.terms || this.#acceptedTerms;
  }

  get isPending(): boolean {
    return this.mutation.isPending || this.#done?.end === 'signed-in';
  }

  /** The email that the server sent a mail to. The answer is the same for a known email. */
  get sentEmail(): string | undefined {
    return this.#done?.end === 'sent' ? this.#done.email : undefined;
  }

  /** What to tell a person who must sign in: this page has no session for the account. */
  get signInNote(): MessageDescriptor | undefined {
    if (this.#done?.end === 'ready') return signUpMessages.ready;
    if (this.#done?.end === 'refused') return signUpMessages.signInToJoin;
    return undefined;
  }

  /** The sign-in page, then the workspace of the invitation. */
  get signInHref(): string {
    return withSignUpSource(loginPath(this.joinedPath), this.source);
  }

  /** The sign-in page, for a person who has an account. */
  get loginHref(): string {
    return withSignUpSource('/login', this.source);
  }

  submit = (
    input: Omit<SignUpInput, 'invitationToken' | 'acceptedTermsVersion' | 'signUpSource'>,
  ): void => {
    if (!this.termsAnswered) return;
    // The toasts are in the frame of the app: an old refusal would stay after the sign-in.
    toast.dismiss();
    const terms = this.terms;
    this.mutation.mutate({
      email: input.email.trim(),
      password: input.password,
      displayName: input.displayName.trim(),
      invitationToken: this.invitationToken,
      ...(terms && this.#acceptedTerms && { acceptedTermsVersion: terms.version }),
      ...(this.source && { signUpSource: this.source }),
    });
  };
}
