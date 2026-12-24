<script lang="ts">
  import ArrowRightIcon from '@lucide/svelte/icons/arrow-right';
  import type { LucideIcon } from '@scylla/ui';
  import { buttonVariants } from '@scylla/ui/primitives';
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

  const id = $props.id();
</script>

<!-- A highlight of a release: the release notes page and the What's new dialog show it. -->
<div
  class={cn(
    'relative flex items-center gap-3 rounded-xl border border-border bg-card p-4',
    link &&
      'group transition-colors hover:bg-accent/40 motion-reduce:transition-none',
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
      <!-- The label names the control that covers the card: a screen reader reads it one time. -->
      <span
        class={cn(
          buttonVariants({ variant: 'link', size: 'sm' }),
          'h-auto max-w-full self-start p-0 text-left whitespace-normal group-hover:underline has-[>svg]:px-0',
        )}
        aria-hidden="true"
      >
        <span id="{id}-link"><MarkedText text={link.label} {words} /></span>
        <ArrowRightIcon
          class="transition-transform duration-150 group-hover:translate-x-0.5 group-has-focus-visible:translate-x-0.5 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </span>
      <!-- The size of the card with its border, whatever the height of its texts: a scroller then
           brings the whole card and its focus ring into view for the keyboard. -->
      <button
        type="button"
        class="absolute -inset-px cursor-pointer rounded-xl outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        aria-labelledby="{id}-link"
        onclick={link.open}
      ></button>
    {/if}
  </div>
</div>
