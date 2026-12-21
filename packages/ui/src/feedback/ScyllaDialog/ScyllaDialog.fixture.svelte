<script lang="ts">
  import ScyllaDialog from './ScyllaDialog.svelte';

  let {
    dismissible = true,
    stable,
    size,
    ...rest
  }: {
    dismissible?: boolean | 'button';
    stable?: number;
    size?: 'md' | 'lg' | 'xl' | '2xl' | '4xl';
    [dataAttribute: `data-${string}`]: unknown;
  } = $props();

  let open = $state(true);
</script>

<button onclick={() => (open = true)}>Open</button>
<ScyllaDialog {...rest} {open} onOpenChange={next => (open = next)} {dismissible} {stable} {size} title="Add member">
  <input aria-label="Email" />
  <button onclick={() => (open = false)}>Done</button>
</ScyllaDialog>
