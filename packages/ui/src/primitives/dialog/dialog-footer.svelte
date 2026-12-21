<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { cn } from '../../utils/index.ts';

  type Props = HTMLAttributes<HTMLDivElement> & {
    /** A short text on the left of the buttons (a step count, a hint); above them on a phone. */
    note?: string;
    children?: Snippet;
  };

  let { class: className, note, children, ...rest }: Props = $props();
</script>

<!-- One gap of 8 px in the two directions: between the stacked buttons of a phone too. -->
<div
  data-slot="dialog-footer"
  class={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
  {...rest}
>
  {@render children?.()}
  {#if note}
    <!-- Last in the reversed column of a phone: above the buttons, centered as the title. First
         in a row, on the left. -->
    <p
      data-slot="dialog-footer-note"
      class="text-center text-xs text-muted-foreground sm:order-first sm:mr-auto sm:self-center sm:text-left"
    >
      {note}
    </p>
  {/if}
</div>
