<script lang="ts" module>
  import type { PageLoader } from '@scylla/core-sdk';

  /** A number for each page loader: two routes that load the same page share it. */
  const pageIds = new WeakMap<PageLoader, number>();
  let lastPageId = 0;
  const pageId = (page: PageLoader | undefined): number => {
    if (!page) return 0;
    let id = pageIds.get(page);
    if (id === undefined) {
      id = ++lastPageId;
      pageIds.set(page, id);
    }
    return id;
  };
</script>

<script lang="ts">
  import { PageTransition } from '@scylla/ui';
  import { isParam, joinPath, splitPath } from '../../compilation/route-path.ts';
  import { location } from '../../runtime/location.state.svelte.ts';
  import { currentMatch } from '../../runtime/route.state.svelte.ts';
  import RouteEntry from './RouteEntry.svelte';

  let { animate = false }: { animate?: boolean } = $props();

  /**
   * What mounts the page again: the page that the route loads, and the URL less the segments of
   * the params that the route keeps inside its page (`inPageParams`). A tab of a page changes its
   * param only: no new mount, no transition. The same holds when the param comes or goes and the
   * route without it loads the same page (`changelog` and `changelog/:version`).
   */
  const pageKey = $derived.by(() => {
    const match = currentMatch();
    if (!match) return location.pathname;
    const inPage = match.route.inPageParams ?? [];
    const segments = splitPath(location.pathname).filter((_, index) => {
      const segment = match.route.path[index];
      return !(segment && isParam(segment) && inPage.includes(segment.slice(1)));
    });
    return `${pageId(match.route.page)}:${joinPath(segments)}`;
  });
</script>

{#if animate}
  <PageTransition key={pageKey}>
    <RouteEntry />
  </PageTransition>
{:else}
  {#key pageKey}
    <RouteEntry />
  {/key}
{/if}
