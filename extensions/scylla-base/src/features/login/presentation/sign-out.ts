import { leaveDocument } from '@scylla/core-sdk';
import { contextStore } from '@platform/context';
import { forgetAccountStorage } from '../infrastructure/account-storage.ts';
import { closeSession } from '../infrastructure/session.ts';

/**
 * Closes the session on the server, removes the local keys of the account, then a full page load:
 * no query, store or permission of the old session survives it. It asks nothing: for a session
 * that the server already ended.
 */
export const leaveSession = async (): Promise<void> => {
  await closeSession();
  contextStore.getState().reset();
  forgetAccountStorage();
  window.location.href = '/login';
};

/** The sign-out that the user chooses: a page with unsaved work asks first, as for a link. */
export const signOut = (): void => leaveDocument(() => void leaveSession());
