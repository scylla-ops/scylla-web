<script lang="ts">
  import { untrack, type Component } from 'svelte';
  import { Redirect, currentSearch, type RouteParams } from '@scylla/core-sdk';
  import { ErrorState } from '@scylla/ui';
  import { Button } from '@scylla/ui/primitives';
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

  const failing = (error: unknown): never => {
    reportPageError(error);
    throw error;
  };

  /** "Try again" after a chunk that could not load: a new import of the page. */
  let attempt = $state(0);
  const loading = $derived.by(() => {
    void attempt;
    return route?.page?.().catch(failing);
  });
</script>

{#snippet failure(retry: () => void)}
  <div class="flex h-full flex-col items-center justify-center gap-4">
    <ErrorState
      title={t(routeEntryMessages.pageFailed)}
      message={t(routeEntryMessages.pageFailedBody)}
    />
    <Button variant="outline" onclick={retry}>{t(routeEntryMessages.tryAgain)}</Button>
  </div>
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
      {@render failure(() => attempt++)}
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
