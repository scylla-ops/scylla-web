<script lang="ts">
  import { Badge, SIDEBAR_FADE } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { highlightIdForNav, isUnseen } from '../whats-new.state.svelte.ts';
  import { layoutMessages } from '../messages/layout.messages.ts';

  /** The path of a sidebar link in its mount. */
  let { url }: { url: string } = $props();

  const highlightId = $derived(highlightIdForNav(url));
</script>

{#if highlightId && isUnseen(highlightId)}
  <!-- The name of the page takes its room first. With no room for the word, the pill wraps to a
       second line, which the clip hides, and the dot under it shows. The word stays for a screen
       reader, and the hint of the dot gives it. -->
  <span
    data-slot="new-badge"
    class={cn('-mr-1 ml-auto flex h-5 min-w-2 shrink-[99999] flex-wrap justify-end overflow-y-clip', SIDEBAR_FADE)}
  >
    <span class="my-1.5 size-2 rounded-full bg-primary" data-hint={t(layoutMessages.newBadge)}></span>
    <span class="relative -ml-2 flex h-5 shrink-0 items-center">
      <!-- It grows to two times its size: 6 px out of the pill, not over the name and the edge. -->
      <span
        class="absolute inset-x-[20%] inset-y-1/4 animate-ping rounded-full bg-primary opacity-40"
      ></span>
      <Badge class="relative px-1">{t(layoutMessages.newBadge)}</Badge>
    </span>
  </span>
{/if}
