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
  <span class={cn('relative ml-auto inline-flex', SIDEBAR_FADE)}>
    <span class="absolute inset-0 animate-ping rounded-full bg-primary opacity-40"></span>
    <Badge class="relative px-1.5">{t(layoutMessages.newBadge)}</Badge>
  </span>
{/if}
