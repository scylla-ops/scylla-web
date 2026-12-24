import { createStore } from './create-store.ts';

/**
 * While `away`, the messages of `Toaster` show at the top of the window: something holds its bottom
 * right corner, e.g. the card of a guided tour.
 */
export const toastPlaceStore = createStore<{ away: boolean }>(() => ({ away: false }));
