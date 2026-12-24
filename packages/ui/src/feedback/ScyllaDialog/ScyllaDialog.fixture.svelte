<script lang="ts">
  import ScyllaDialog from './ScyllaDialog.svelte';

  let {
    dismissible = true,
    busy = false,
    stable,
    size,
    ...rest
  }: {
    dismissible?: boolean | 'button';
    busy?: boolean;
    stable?: number;
    size?: 'md' | 'lg' | 'xl' | '2xl' | '4xl';
    [dataAttribute: `data-${string}`]: unknown;
  } = $props();

  let open = $state(true);
</script>

<button onclick={() => (open = true)}>Open</button>
<ScyllaDialog {...rest} {open} onOpenChange={next => (open = next)} {dismissible} {busy} {stable} {size} title="Add member">
  <input aria-label="Email" />
  <input type="search" aria-label="Search" />
  <button onclick={() => (open = false)}>Done</button>
</ScyllaDialog>
