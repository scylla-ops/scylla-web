import { ScyllaError } from '@shared/utils/scylla-error.ts';

/** The end of a sign-in: a session, an account that waits for its check, or a refusal. */
export type SignInOutcome = 'signed-in' | 'email-not-verified' | 'refused';

/**
 * For a sign-in whose refusal the page shows itself: gives it as data instead of throwing it to the
 * global error toast. Any other error throws.
 */
export const signInOutcomeOf = async (call: Promise<void>): Promise<SignInOutcome> => {
  try {
    await call;
    return 'signed-in';
  } catch (error) {
    const { code, reason } = ScyllaError.from(error);
    if (reason === 'EMAIL_NOT_VERIFIED') return 'email-not-verified';
    if (code === 'INVALID_CREDENTIALS') return 'refused';
    throw error;
  }
};
