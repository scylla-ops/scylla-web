<script lang="ts">
  import type { Snippet } from 'svelte';
  import { cn } from '../../utils/index.ts';

  interface Props {
    /** The way back (`outline`), then the main action, last. */
    children: Snippet;
    /** For a form taller than the screen: the row stays in view, from 640 px up. */
    sticky?: boolean;
    class?: string;
  }

  let { children, sticky = false, class: className }: Props = $props();
</script>

<!--
  On a phone the buttons are stacked, the main action on top. A sticky row would then hide a large
  part of the form, so it is the last row there. 64 px from the bottom: over the band of the shell.
  A sticky offset starts above the bottom padding of the scroll area (that of `ShellFrame`, 8 px,
  then 32 px from 768 px up, or its band), thus the offset is 64 px less this padding.
-->
<div
  data-slot="form-actions"
  class={cn(
    'flex flex-col-reverse gap-2 max-sm:[&_:is(a,button)]:h-11 max-sm:[&_:is(a,button)]:w-full sm:flex-row sm:items-center sm:justify-end',
    sticky &&
      'sm:sticky sm:z-10 sm:rounded-xl sm:border sm:bg-card sm:p-3 sm:shadow-sm',
    sticky &&
      'sm:bottom-[calc(4rem-max(0.5rem,var(--shell-bottom-inset,0px)))] md:bottom-[calc(4rem-max(2rem,var(--shell-bottom-inset,0px)))]',
    className,
  )}
>
  {@render children()}
</div>
