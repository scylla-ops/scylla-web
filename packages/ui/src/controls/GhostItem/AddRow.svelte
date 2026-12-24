<script lang="ts">
  import type { LucideIcon } from '../../icon.ts';
  import { enter, exit } from '../../motion/enter.ts';
  import GhostItem from './GhostItem.svelte';

  interface Props {
    /** The text of the action in the header of the page, e.g. "New secret". */
    label: string;
    icon?: LucideIcon;
    /** A link. Unset: a button. */
    href?: string;
    onclick?: () => void;
    /**
     * The person can add an item, and the list shows all of its last rows: not during its load,
     * a failure, a search, a filter or a selection, and not when it is empty.
     */
    shown: boolean;
    [key: `data-${string}`]: string | undefined;
  }

  let { label, icon, href, onclick, shown, ...rest }: Props = $props();
</script>

<!-- 64 px: the 8 px that part it from the list, then the height of a row. -->
{#if shown}
  <div class="pt-2" data-part="add-row" in:enter out:exit>
    <GhostItem {label} shape="row" {icon} {href} {onclick} class="h-14" {...rest} />
  </div>
{/if}
