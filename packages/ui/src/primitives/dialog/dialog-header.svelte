<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { cn } from '../../utils/index.ts';

  type Props = HTMLAttributes<HTMLDivElement> & { children?: Snippet };

  let { class: className, children, ...rest }: Props = $props();
</script>

<!--
  The close button goes 8 px into the content of the card. 24 px of padding keep the text 16 px
  clear of it: on the two sides of a phone, where the title is centered, and on the right from
  640 px up. A header with its own padding also sets `sm:pl-`.
-->
<div
  data-slot="dialog-header"
  class={cn('flex flex-col space-y-1.5 px-6 text-center sm:pl-0 sm:text-left', className)}
  {...rest}
>
  {@render children?.()}
</div>
