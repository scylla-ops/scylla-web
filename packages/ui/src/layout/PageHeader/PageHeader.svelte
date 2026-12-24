<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { Skeleton } from '../../primitives/index.ts';
  import { cn } from '../../utils/index.ts';

  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'children'> {
    title: string | Snippet;
    /** The title waits for the server: a bar takes its place, and the place of a missing text. */
    loading?: boolean;
    /** The icon of an entity, 48 px. */
    leading?: Snippet;
    /** On the line of the title, under it when there is no room. */
    badges?: Snippet;
    description?: string;
    /** A line of facts under the title. It keeps its height when it is empty. */
    meta?: Snippet;
    /** The other actions. On a narrow header they go under the text. */
    secondary?: Snippet;
    /** The main action or the menu: always at the end of the line of the title. */
    pinned?: Snippet;
    ref?: HTMLElement | null;
  }

  let {
    title,
    loading = false,
    leading,
    badges,
    description,
    meta,
    secondary,
    pinned,
    ref = $bindable(null),
    class: className,
    ...rest
  }: Props = $props();

  /** A name of more than two lines beside the actions: the actions go under it, at each width. */
  const LONG_TITLE = 40;
  const longTitle = $derived(typeof title === 'string' && title.length > LONG_TITLE);
  const waitsForText = $derived(loading && !description && !meta);
  const hasText = $derived(!!description || !!meta || waitsForText);
</script>

<!-- The header is the container, the grid its one child: a container cannot query itself. -->
<header
  bind:this={ref}
  {...rest}
  data-slot="page-header"
  class={cn('@container/page-header w-full', className)}
>
  <div
    class="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-y-2 @lg/page-header:grid-cols-[auto_minmax(min(12rem,40%),1fr)_auto_auto] @lg/page-header:gap-y-1"
  >
    {#if leading}
      <div
        class={cn(
          'col-start-1 row-start-1 mr-4 flex [&:not(:has(*))]:hidden',
          hasText && '@lg/page-header:row-span-2 @lg/page-header:mt-2',
        )}
      >
        {@render leading()}
      </div>
    {/if}

    <div
      class="col-start-2 row-start-1 flex min-h-11 min-w-0 flex-wrap items-center gap-x-3 gap-y-1 self-center pr-2 sm:min-h-10 @lg/page-header:self-start"
    >
      {#if loading}
        <div aria-hidden="true" class="flex h-7.5 items-center sm:h-10">
          <Skeleton class="h-7 w-56 max-w-full" />
        </div>
      {:else}
        <h1 class="min-w-0 [overflow-wrap:anywhere]">
          {#if typeof title === 'string'}{title}{:else}{@render title()}{/if}
        </h1>
        {@render badges?.()}
      {/if}
    </div>

    {#if hasText}
      <div
        class="col-span-full row-start-2 flex min-w-0 flex-col gap-1 text-sm text-muted-foreground @lg/page-header:col-start-2"
      >
        {#if description}<p class="max-w-3xl">{description}</p>{/if}
        {#if meta}<div data-part="page-header-meta" class="min-h-5 min-w-0">{@render meta()}</div>{/if}
        {#if waitsForText}
          <div aria-hidden="true" class="flex h-5 items-center">
            <Skeleton class="h-4 w-64 max-w-full" />
          </div>
        {/if}
      </div>
    {/if}

    <!-- A snippet often renders nothing (no permission): its box then takes no room. -->
    {#if secondary}
      <div
        data-part="page-header-secondary"
        class={cn(
          'col-span-full flex flex-wrap items-center justify-end gap-2 [&:not(:has(*))]:hidden',
          !longTitle &&
            '@lg/page-header:col-span-1 @lg/page-header:col-start-3 @lg/page-header:row-start-1 @lg/page-header:min-h-10 @lg/page-header:pl-2',
        )}
      >
        {@render secondary()}
      </div>
    {/if}

    {#if pinned}
      <div
        data-part="page-header-pinned"
        class="col-start-3 row-start-1 flex h-11 items-center gap-2 pl-2 max-sm:[&_button]:min-h-11 max-sm:[&_button]:min-w-11 sm:h-10 @lg/page-header:col-start-4 [&:not(:has(*))]:hidden"
      >
        {@render pinned()}
      </div>
    {/if}
  </div>
</header>
