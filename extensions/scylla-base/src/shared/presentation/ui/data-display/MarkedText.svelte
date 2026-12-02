<script lang="ts">
  import { markParts } from '../../presenters/search-marks.presenter.ts';

  interface Props {
    text: string;
    /** The folded words of a search: each place of one is underlined, as in the command bar. */
    words?: readonly string[];
  }

  let { text, words = [] }: Props = $props();

  const parts = $derived(markParts(text, words));
</script>

{#each parts as part, index (index)}{#if part.hit}<span class="underline decoration-primary decoration-2 underline-offset-2">{part.text}</span>{:else}{part.text}{/if}{/each}
