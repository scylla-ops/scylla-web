<script lang="ts">
  import { untrack, type Component } from 'svelte';
  import { onlineManager } from '@tanstack/query-core';
  import { Redirect, currentSearch, type PageLoader, type RouteParams } from '@scylla/core-sdk';
  import { ErrorState } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { fillTarget } from '../../compilation/route-path.ts';
  import { currentMatch, routeGuard } from '../../runtime/route.state.svelte.ts';
  import { routeEntryMessages } from './route-entry.messages.ts';

  const { route, params } = untrack(() => {
    const match = currentMatch();
    return { route: match?.route, params: { ...match?.params } };
  });
  const wrappers = route?.wrappers ?? [];
  const Guard = routeGuard();

  /** The boundary and the catch swallow the error: write it, so a bug of a page is still seen. */
  const reportPageError = (error: unknown) => console.error('[RouteEntry] page failed', error);

  /** The chunk of the page did not load. */
  let importFailed = false;
  const failing = (error: unknown): never => {
    importFailed = true;
    reportPageError(error);
    throw error;
  };

  /** The module that "Try again" loaded. */
  let reloaded = $state.raw<ReturnType<PageLoader> | undefined>();
  /**
   * Lazy: the import starts when the `{#await}` block reads it, which handles its rejection. A
   * redirect and a guard that shows no page start no import, so no rejection is left unhandled.
   */
  const loading = $derived(reloaded ?? route?.page?.().catch(failing));

  /** A page opened with no network has no chunk: it says so, and comes when the network is back. */
  let offline = $state(!onlineManager.isOnline());

  /**
   * "Try again" after a chunk that could not load: a new import of the page, out of the `{#await}`
   * block. The error state stays in place while it runs; the page replaces it only on success.
   */
  let importing = $state(false);
  const importAgain = () => {
    const page = route?.page;
    if (importing || !page) return;
    importing = true;
    page().then(
      module => {
        importing = false;
        importFailed = false;
        offline = false;
        reloaded = Promise.resolve(module);
      },
      (error: unknown) => {
        reportPageError(error);
        importing = false;
        offline = !onlineManager.isOnline();
      },
    );
  };

  $effect(() =>
    onlineManager.subscribe(online => {
      // The text stays until the new import ends: no other error shows for a moment.
      if (online && importFailed) importAgain();
      else offline = !online;
    }),
  );
</script>

{#snippet failure(retry: () => void, retrying = false)}
  <ErrorState
    title={t(routeEntryMessages.pageFailed)}
    message={t(routeEntryMessages.pageFailedBody)}
    onRetry={retry}
    {retrying}
  />
{/snippet}

{#snippet content()}
  {#if route?.redirect !== undefined}
    <Redirect to={fillTarget(route.redirect, params) + currentSearch()} />
  {:else if loading}
    {#await loading then module}
      {@const Page = module.default as Component<RouteParams>}
      <svelte:boundary onerror={reportPageError}>
        <!--
          A block that is new with the page: the enter transitions of its parts play on a change
          of the page, not at its first paint, which the page transition animates.
        -->
        {#key Page}
          <Page {...params} />
        {/key}

        {#snippet failed(_error, reset)}
          {@render failure(reset)}
        {/snippet}
      </svelte:boundary>
    {:catch}
      {#if offline}
        <ErrorState title={t(routeEntryMessages.offline)} message={t(routeEntryMessages.offlineHint)} offline />
      {:else}
        {@render failure(importAgain, importing)}
      {/if}
    {/await}
  {/if}
{/snippet}

{#snippet guarded()}
  {#if route?.permission === undefined || !Guard}
    {@render content()}
  {:else}
    <Guard permission={route.permission}>
      {@render content()}
    </Guard>
  {/if}
{/snippet}

{#snippet wrapped(index: number)}
  {#if index < wrappers.length}
    {@const Wrapper = wrappers[index]}
    <Wrapper {params}>
      {@render wrapped(index + 1)}
    </Wrapper>
  {:else}
    {@render guarded()}
  {/if}
{/snippet}

{@render wrapped(0)}
