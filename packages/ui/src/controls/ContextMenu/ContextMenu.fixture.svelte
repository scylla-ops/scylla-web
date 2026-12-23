<!-- Two rows with a context menu, a field and a link in the first one, and a control outside. -->
<script lang="ts">
  import ContextMenu from './ContextMenu.svelte';
  import type { ContextMenuGroup } from './context-menu.ts';

  interface Props {
    groups: readonly ContextMenuGroup[];
    onOutside?: (event: Event) => void;
  }

  let { groups, onOutside }: Props = $props();
</script>

<div data-context-menu-target data-testid="row">
  <button type="button">deploy-web</button>
  <input aria-label="Note" />
  <a href="/jobs">Jobs</a>
  <ContextMenu {groups} label="deploy-web" />
</div>
<div data-context-menu-target data-testid="other">
  <ContextMenu {groups} label="e2e" />
</div>
<button type="button" onpointerdown={onOutside} onmousedown={onOutside} onclick={onOutside}>
  Outside
</button>
