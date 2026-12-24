import { guardLeave } from '@scylla/core-sdk';

/**
 * While `dirty`: a navigation in the app goes to `hold`, which gets the function that goes on with
 * it, and a reload or a closed tab shows the prompt of the browser. The guard reads `dirty` again
 * at the navigation: a save that succeeded just before it lets it go, also before the effect runs
 * again.
 */
export const holdLeave = (dirty: () => boolean, hold: (leave: () => void) => void): void => {
  $effect(() => {
    if (!dirty()) return;
    return guardLeave(leave => {
      if (!dirty()) return false;
      hold(leave);
      return true;
    });
  });
};
