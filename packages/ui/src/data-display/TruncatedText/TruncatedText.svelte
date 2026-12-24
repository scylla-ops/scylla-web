<script lang="ts">
  import type { Snippet } from 'svelte';
  import { cn } from '../../utils/index.ts';

  interface Props {
    children: Snippet;
    /** The hint, when it says more than `children`. */
    tooltip?: string;
    class?: string;
  }

  let { children, tooltip = '', class: className }: Props = $props();
</script>

<!--
  A text on one line. The hint gives it whole when it is cut (`HintHost`): an empty `data-hint` is
  the text itself. Needs a bounded parent (`min-w-0`).
-->
<span data-hint={tooltip} class={cn('block min-w-0 truncate text-left', className)}>
  {@render children()}
</span>
