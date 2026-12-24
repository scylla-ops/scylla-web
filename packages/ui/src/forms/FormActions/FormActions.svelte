<script lang="ts">
  import type { Snippet } from 'svelte';
  import { cn } from '../../utils/index.ts';
  import { shareRowHeight } from './form-actions.attachments.ts';

  interface Props {
    /** The way back (`outline`), then the main action, last. */
    children: Snippet;
    /**
     * For a form taller than the screen: the row stays in view, on a phone too. It gives its height
     * to its parent as `--form-actions-height`: the fields use it as their scroll margin.
     */
    sticky?: boolean;
    class?: string;
  }

  let { children, sticky = false, class: className }: Props = $props();
</script>

{#snippet row(classes: string)}
  <div data-slot="form-actions" class={cn('flex gap-2', classes, className)}>
    {@render children()}
  </div>
{/snippet}

{#if sticky}
  <!--
    A box on the color of the page, from the row to the bottom of the scroll area: nothing of the
    form shows under the row or beside its corners, and a fade ends the form over it. A sticky
    offset starts above the bottom padding of the scroll area (that of `ShellFrame`), thus the
    negative offset. 4 px more on each side: the focus rings of the form end there.
  -->
  <div
    data-slot="form-actions-dock"
    class="sticky bottom-[calc(-1*max(0.5rem,var(--shell-bottom-inset,0px)))] z-10 -mx-1 border-t bg-background px-1 pt-2 pb-[max(0.5rem,calc(var(--shell-bottom-inset,0px)+0.5rem))] before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-4 before:bg-linear-to-t before:from-background before:to-transparent sm:border-t-0 sm:pt-0 sm:pb-[max(1rem,calc(var(--shell-bottom-inset,0px)+0.5rem))] md:bottom-[calc(-1*max(2rem,var(--shell-bottom-inset,0px)))]"
    {@attach shareRowHeight}
  >
    <!-- On a phone the two buttons are side by side: a stack would hide a large part of the form. -->
    {@render row(
      'items-center max-sm:*:flex-1 max-sm:[&_:is(a,button)]:h-11 max-sm:[&_:is(a,button)]:flex-1 sm:justify-end sm:rounded-xl sm:border sm:bg-card sm:p-3 sm:shadow-sm',
    )}
  </div>
{:else}
  <!-- On a phone the buttons are stacked, the main action on top. -->
  {@render row(
    'flex-col-reverse max-sm:[&_:is(a,button)]:h-11 max-sm:[&_:is(a,button)]:w-full sm:flex-row sm:items-center sm:justify-end',
  )}
{/if}
