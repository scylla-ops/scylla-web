<!-- A row of a list with its context menu, a field in the row, and a control outside of it. -->
<script lang="ts">
  import ContextMenu from './ContextMenu.svelte';
  import type { ContextMenuGroup } from './context-menu.ts';

  interface Props {
    groups: readonly ContextMenuGroup[];
  }

  let { groups }: Props = $props();
</script>

<div data-context-menu-target data-testid="row">
  <button type="button">deploy-web</button>
  <input aria-label="Note" />
  <ContextMenu {groups} label="deploy-web" />
</div>
<button type="button">Outside</button>
