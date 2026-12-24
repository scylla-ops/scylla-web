<script lang="ts">
  import PageAction from './PageAction.svelte';
  import PageHeader from './PageHeader.svelte';

  interface Props {
    /** The buttons go away, as for a person with no permission. */
    empty?: boolean;
    title?: string;
  }

  let { empty = false, title = 'Runners' }: Props = $props();
</script>

{#snippet meta()}<span>id-1</span>{/snippet}
{#snippet secondary()}{#if !empty}<button type="button">Import</button>{/if}{/snippet}
{#snippet pinned()}{#if !empty}<PageAction label="New runner" />{/if}{/snippet}

<PageHeader {title} {meta} {secondary} {pinned} />
