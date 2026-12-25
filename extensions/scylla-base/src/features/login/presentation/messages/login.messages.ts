import { msg } from '@lingui/core/macro';

export const loginMessages = {
  title: msg`Sign in`,
  description: msg`Enter your email or username, and your password.`,
  // Named after the field id, `identifier`: a contributor can turn this field into an email
  // input, so the key does not say "username". Override `description` with it.
  identifier: msg`Email or username`,
  identifierPlaceholder: msg`name@example.com or username`,
  // At the end of the label, when the page fills in an address that it knows.
  notYou: msg`Not you?`,
  // For a screen reader. It starts with the text that shows.
  notYouLabel: msg`Not you? Clear the address`,
  password: msg`Password`,
  passwordPlaceholder: msg`••••••••`,
  submit: msg`Sign in`,
  forgotPassword: msg`Forgot password?`,
  // Under a refused sign-in. The two texts are the same for each account.
  refused: msg`Incorrect email or password.`,
  newAccount: msg`New account? Open the link in our mail first.`,
};
