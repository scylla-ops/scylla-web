<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import Button from '../button/button.svelte';

  type Props = HTMLButtonAttributes & { children?: Snippet };

  let { class: className, children, ...rest }: Props = $props();
</script>

<!-- Plain button for the same reason as `alert-dialog-action.svelte`. -->
<Button variant="outline" class={className} {...rest}>
  {@render children?.()}
</Button>
