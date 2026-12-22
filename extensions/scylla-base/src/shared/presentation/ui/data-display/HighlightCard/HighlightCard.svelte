<script lang="ts">
  import ArrowRightIcon from '@lucide/svelte/icons/arrow-right';
  import type { LucideIcon } from '@scylla/ui';
  import { Button } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import MarkedText from '../MarkedText.svelte';

  interface Props {
    icon: LucideIcon;
    title: string;
    description: string;
    /** The link of the card: the whole card opens it. Unset: the card has no link. */
    link?: { label: string; open: () => void };
    /** The folded words of a search: each place of one is underlined. */
    words?: readonly string[];
    /** The level of its title in the page. */
    level?: 3 | 4;
    class?: string;
  }

  let {
    icon: Icon,
    title,
    description,
    link,
    words = [],
    level = 3,
    class: className,
  }: Props = $props();
</script>

<!-- A highlight of a release: the release notes page and the What's new dialog show it. -->
<div
  class={cn(
    'relative flex items-center gap-3 rounded-xl border border-border bg-card p-4',
    link &&
      'group transition-colors hover:bg-accent/40 has-focus-visible:ring-2 has-focus-visible:ring-ring motion-reduce:transition-none',
    className,
  )}
>
  <span
    class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10"
    aria-hidden="true"
  >
    <Icon class="size-5 text-primary" />
  </span>
  <div class="flex min-w-0 flex-1 flex-col gap-1">
    <svelte:element this={`h${level}`} class="text-sm text-foreground">
      <MarkedText text={title} {words} />
    </svelte:element>
    <p class="text-sm text-muted-foreground"><MarkedText text={description} {words} /></p>
    {#if link}
      <!-- The card shows the focus ring: the scroll margin holds the card above and below its link. -->
      <Button
        variant="link"
        size="sm"
        class="h-auto scroll-mt-48 scroll-mb-8 self-start p-0 outline-hidden after:absolute after:inset-0 after:rounded-xl has-[>svg]:px-0 focus-visible:ring-0 focus-visible:ring-offset-0"
        onclick={link.open}
      >
        <span><MarkedText text={link.label} {words} /></span>
        <ArrowRightIcon
          class="transition-transform duration-150 group-hover:translate-x-0.5 group-has-focus-visible:translate-x-0.5 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </Button>
    {/if}
  </div>
</div>
