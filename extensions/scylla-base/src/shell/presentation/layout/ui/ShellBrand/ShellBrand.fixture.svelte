<script lang="ts">
  import ShellBrand from './ShellBrand.svelte';

  /** The rail around the brand: its `group` and its state, as `Rail` of the core sets them. */
  let { open = false }: { open?: boolean } = $props();
</script>

<nav
  data-slot="sidebar-rail-panel"
  data-state={open ? 'expanded' : 'collapsed'}
  data-collapsible={open ? '' : 'icon'}
  class="group"
>
  <ShellBrand />
</nav>
