import { untrack } from 'svelte';
import { currentPathname, currentSearch, navigateTo } from '@scylla/core-sdk';

/**
 * Opens a form of the page from its URL: `?add` of a link of the sidebar or of the search bar. It
 * calls `open`, then takes the parameter away, thus a second press on the link opens the form again
 * and a reload does not. The other parameters stay. `open` checks the permission: with none, the
 * parameter goes away and nothing opens.
 *
 * Call it while the component initializes.
 */
export const onOpenRequest = (name: string, open: () => void): void => {
  // The page that leaves stays on the screen during its transition: the request is not for it.
  const page = currentPathname();

  $effect(() => {
    if (currentPathname() !== page) return;
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- parses the query string once, never state
    const params = new URLSearchParams(currentSearch());
    if (!params.has(name)) return;
    params.delete(name);
    const query = params.toString();
    untrack(() => {
      navigateTo(`${page}${query ? `?${query}` : ''}`, { replace: true });
      open();
    });
  });
};
