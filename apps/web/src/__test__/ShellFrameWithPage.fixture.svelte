<script lang="ts">
  import type { Component, Snippet } from 'svelte';

  /** The frame of the shell (`router.shell`), with a page that has no data. */
  let { frame: Frame }: { frame: Component<{ children: Snippet }> } = $props();
</script>

<Frame>
  <p>page</p>
</Frame>
