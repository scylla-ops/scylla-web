<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { cn } from '../../utils/index.ts';
  import { enter } from '../../motion/enter.ts';
  import { TABLE_FRAME_CLASS } from './table-frame.ts';

  type Props = HTMLAttributes<HTMLDivElement> & { children?: Snippet };

  let { class: className, children, ...rest }: Props = $props();
</script>

<!-- A table that replaces its skeleton fades in. -->
<div
  in:enter
  data-slot="table-frame"
  class={cn(TABLE_FRAME_CLASS, className)}
  {...rest}
>
  {@render children?.()}
</div>
