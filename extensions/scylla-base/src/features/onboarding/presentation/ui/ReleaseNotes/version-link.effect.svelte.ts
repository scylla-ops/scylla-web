import { untrack } from 'svelte';
import { routeParams, routePathname } from '@scylla/core-sdk';

/**
 * A link to the release notes: a new object for each link, so that the same version twice is two
 * links. `undefined`: the page with no version.
 */
export interface VersionLink {
  readonly version: string | undefined;
}

/**
 * The version of the address (`/help/changelog/0.7.3`). The router keeps the page mounted when it
 * changes (`inPageParams`), so the page follows it here: the link that opened the page, then each
 * link from outside the page (the command bar, the What's new dialog, Back and Forward). `arrive`
 * gets its version first. A jump of the page writes the address too, and scrolls by itself:
 * `jumped` names its version, so that the page does not scroll a second time. `path` is the address
 * of the page with no version: during the exit of the page, the router shows the next page already.
 */
export const followVersionLink = (
  path: string,
  version: string | undefined,
  arrive: (version: string | undefined) => void,
) => {
  let at = version;
  let link = $state.raw<VersionLink | null>(version === undefined ? null : { version });

  $effect(() => {
    const pathname = routePathname();
    if (pathname !== path && !pathname.startsWith(`${path}/`)) return;
    const next = routeParams().version;
    if (next === at) return;
    at = next;
    untrack(() => arrive(next));
    link = { version: next };
  });

  return {
    /** Reactive. The last link, or `null` when the page opened with no version. */
    get link() {
      return link;
    },
    /** A jump of the page: the address names this version now, and the page scrolls to it. */
    jumped(next: string) {
      at = next;
    },
  };
};
