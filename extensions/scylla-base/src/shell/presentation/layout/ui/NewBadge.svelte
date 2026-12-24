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
  <!-- Closer to the end of the row than another mark: the name of the page needs the room. -->
  <span class={cn('relative -mr-1 ml-auto inline-flex', SIDEBAR_FADE)}>
    <!-- It grows to two times its size: 6 px out of the badge, not over the name and the edge. -->
    <span class="absolute inset-[20%] animate-ping rounded-full bg-primary opacity-40"></span>
    <Badge class="relative px-1">{t(layoutMessages.newBadge)}</Badge>
  </span>
{/if}
