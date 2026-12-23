<!-- The actions of a row that is a click target, as in a list. -->
<script lang="ts">
  import PlayIcon from '@lucide/svelte/icons/play';
  import { DropdownMenuItem, DropdownMenuSeparator } from '../../primitives/index.ts';
  import IconButton from '../IconButton/IconButton.svelte';
  import RowActions from './RowActions.svelte';

  let {
    menu = true,
    busy = false,
    onRow,
    onRun,
    onEdit,
  }: {
    menu?: boolean;
    busy?: boolean;
    onRow?: () => void;
    onRun?: (event: MouseEvent) => void;
    onEdit?: (event: Event) => void;
  } = $props();
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div onclick={() => onRow?.()}>
  <RowActions name="Build" {menu}>
    {#snippet primary()}
      <IconButton icon={PlayIcon} tooltip="Run" {busy} onclick={onRun} />
    {/snippet}
    <DropdownMenuItem onSelect={onEdit}>Edit</DropdownMenuItem>
    <DropdownMenuSeparator />
    <DropdownMenuItem variant="destructive">Delete</DropdownMenuItem>
  </RowActions>
</div>
