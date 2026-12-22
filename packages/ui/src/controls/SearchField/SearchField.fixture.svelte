<script lang="ts">
  import { untrack } from 'svelte';
  import type { HTMLInputAttributes } from 'svelte/elements';
  import ScyllaDialog from '../../feedback/ScyllaDialog/ScyllaDialog.svelte';
  import SearchField from './SearchField.svelte';

  let {
    value = '',
    shortcut = false,
    inDialog = false,
    layer,
    onInput,
    onClear,
    onkeydown,
  }: {
    value?: string;
    shortcut?: boolean;
    inDialog?: boolean;
    /** A layer over the page, with this role and one button. */
    layer?: 'dialog' | 'alertdialog' | 'menu' | 'listbox';
    onInput?: (value: string) => void;
    onClear?: () => void;
    onkeydown?: HTMLInputAttributes['onkeydown'];
  } = $props();

  let text = $state(untrack(() => value));
  let open = $state(true);
</script>

{#snippet field()}
  <SearchField
    bind:value={text}
    label="Search the runners"
    placeholder="Search by name"
    {shortcut}
    {onInput}
    {onClear}
    {onkeydown}
  />
{/snippet}

{#if inDialog}
  <ScyllaDialog {open} onOpenChange={next => (open = next)} title="Choose a runner">
    {@render field()}
  </ScyllaDialog>
{:else}
  <div class="flex items-center gap-3">
    {@render field()}
    <button type="button">Online</button>
  </div>
  <input aria-label="Note" />
  <p data-testid="text">{text}</p>
  {#if layer}
    <div role={layer} aria-label="Layer" tabindex="-1">
      <button type="button">In the layer</button>
    </div>
  {/if}
{/if}
