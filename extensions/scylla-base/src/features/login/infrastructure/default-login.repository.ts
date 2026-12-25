import { t } from '@lingui/core/macro';
import type {
  LoginRepository,
  SignUpInput,
} from '@base/features/login/domain/repository/login.repository.ts';
import type { PasswordResetDelivery } from '@base/features/login/domain/structs/password-reset-delivery.struct.ts';
import type { PendingLink } from '@base/features/login/domain/structs/pending-link.struct.ts';
import type { SignInMethods } from '@base/features/login/domain/structs/sign-in-methods.struct.ts';
import type {
  TermsAcceptance,
  TermsStatus,
} from '@base/features/login/domain/structs/terms-status.struct.ts';
import type { IAccountServiceClient } from '@base/generated/scylla/accounts/v1/account_service.client.ts';
import type { IProfileServiceClient } from '@base/generated/scylla/accounts/v1/profile_service.client.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { idValue } from '@shared/infrastructure/grpc/wrappers.ts';
import { signInMethodsToDomain } from './grpc-sign-in-methods.mapper.ts';
import { termsAcceptanceToDomain, termsStatusToDomain } from './grpc-terms.mapper.ts';
import { openSession, rememberUser } from './session.ts';

/**
 * UNAUTHENTICATED here means wrong credentials, not an expired session: re-code it,
 * or the global handler signs out and reloads the login page. The backend message
 * is dropped: it could tell whether the account exists.
 */
const invalidCredentials = () =>
  new ScyllaError(t`Incorrect credentials`, { code: 'INVALID_CREDENTIALS' });

export class DefaultLoginRepository implements LoginRepository {
  constructor(
    private readonly accounts: IAccountServiceClient,
    private readonly profiles: IProfileServiceClient,
  ) {}

  public async login(identifier: string, password: string): Promise<void> {
    let token;
    try {
      // `cookie`: the server keeps the refresh token in an HttpOnly cookie.
      ({ token } = await this.accounts.signIn({ identifier, password, cookie: true }).response);
    } catch (error) {
      throw ScyllaError.from(error).code === 'UNAUTHENTICATED' ? invalidCredentials() : error;
    }
    // The token first: `GetMe` needs it.
    openSession(token);
    rememberUser(await this.currentUserId());
  }

  /** The id of the user of the session. */
  public async currentUserId(): Promise<string> {
    const { user } = await this.profiles.getMe({}).response;
    return idValue(user?.id);
  }

  public async listSignInMethods(): Promise<SignInMethods> {
    return signInMethodsToDomain(await this.accounts.listSignInMethods({}).response);
  }

  public async pendingLink(): Promise<PendingLink> {
    const { providerName, email, displayName } = await this.accounts.getPendingLink({}).response;
    return { providerName, email, displayName };
  }

  public async linkPendingIdentity(password: string): Promise<string> {
    const { returnTo } = await this.accounts.linkPendingIdentity({ password }).response;
    return returnTo;
  }

  public async signUp(input: SignUpInput) {
    const { email, password, displayName, invitationToken = '' } = input;
    const { acceptedTermsVersion, signUpSource } = input;
    await this.accounts.signUp({
      email,
      password,
      displayName,
      invitationToken,
      acceptedTermsVersion,
      signUpSource,
    }).response;
  }

  public async termsStatus(): Promise<TermsStatus> {
    return termsStatusToDomain(await this.profiles.getMe({}).response);
  }

  public async acceptTerms(version: string): Promise<TermsAcceptance> {
    const { acceptance } = await this.profiles.acceptTerms({ version }).response;
    return acceptance
      ? termsAcceptanceToDomain(acceptance)
      : { version, acceptedAt: new Date().toISOString() };
  }

  public async verifyEmail(token: string): Promise<string | undefined> {
    const { email } = await this.accounts.verifyEmail({ token }).response;
    return email || undefined;
  }

  public async resendVerificationEmail(email: string): Promise<void> {
    await this.accounts.resendVerificationEmail({ email }).response;
  }

  /** The server sends a mail; with no mail server, it writes the link in its log. */
  public async requestPasswordReset(email: string): Promise<PasswordResetDelivery> {
    await this.accounts.requestPasswordReset({ email }).response;
    return 'unknown';
  }

  public async resetPassword(token: string, password: string): Promise<string | undefined> {
    const { email } = await this.accounts.resetPassword({ token, password }).response;
    return email || undefined;
  }
}
