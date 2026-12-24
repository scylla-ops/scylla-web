<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    class?: string;
    onSelect?: () => void;
    children?: Snippet;
    'aria-describedby'?: string;
  }

  let { class: className, onSelect, children, ...rest }: Props = $props();
</script>

<div class={className} role="presentation" onclick={onSelect} {...rest}>
  {@render children?.()}
</div>
