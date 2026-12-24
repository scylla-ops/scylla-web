import { msg } from '@lingui/core/macro';

/** What did not load because the network is off. It loads by itself when the network comes back. */
export const loadFailureMessages = {
  offline: msg`You're offline`,
  offlineHint: msg`This will load as soon as you're back online.`,
};
