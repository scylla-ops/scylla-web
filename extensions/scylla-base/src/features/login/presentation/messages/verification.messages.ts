import { msg } from '@lingui/core/macro';

/** The texts of a new link to verify an email: on the sign-in, sign-up and verify pages. */
export const verificationMessages = {
  sender: (sender: string) =>
    msg`The mail comes from ${sender}. Not in your inbox? Look in your spam or junk folder.`,
  spam: msg`Not in your inbox? Look in your spam or junk folder.`,
  resend: msg`Send the link again`,
  // On the sign-in page, for any email: the text does not tell whether an account uses it.
  sendNew: msg`Send me a new link`,
  sent: (email: string) =>
    msg`If ${email} belongs to an account that isn't active yet, we sent it a new link.`,
  resent: (email: string) => msg`We sent a new link to ${email}.`,
  resentIfPending: msg`If an account with this email waits for its check, we sent it a new link.`,
  limited: msg`Too many attempts. Try again in a few minutes.`,
};
