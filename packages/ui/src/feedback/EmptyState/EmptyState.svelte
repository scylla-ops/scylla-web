<script lang="ts">
  import type { Snippet } from 'svelte';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import type { LucideIcon } from '../../icon.ts';
  import { enter } from '../../motion/enter.ts';
  import { Button } from '../../primitives/index.ts';
  import { cn } from '../../utils/index.ts';
  import type { EmptyStateAction, EmptyStateSize } from './empty-state.ts';

  interface Props {
    icon: LucideIcon;
    title: string;
    description?: string;
    /** Unset for a person who may not do it: an empty state shows no button that never works. */
    action?: EmptyStateAction;
    /** Other ways to begin, under the action: for example ready-made items. */
    children?: Snippet;
    /**
     * `compact` in a container that has its own frame (a card, a table body, a panel), and for a
     * filter or a search with no match.
     */
    size?: EmptyStateSize;
    /** `h2` for the full form, `h3` for the compact form. */
    titleTag?: 'h2' | 'h3';
    class?: string;
  }

  let {
    icon: Icon,
    title,
    description,
    action,
    children,
    size = 'default',
    titleTag,
    class: className,
  }: Props = $props();

  const ActionIcon = $derived(action?.icon ?? PlusIcon);
  const compact = $derived(size === 'compact');
  const tag = $derived(titleTag ?? (compact ? 'h3' : 'h2'));
</script>

<!-- The full box fits its content and keeps a minimum height: no blank space above the icon.
  The compact form is one column: its two blocks are `contents`, so one gap spaces all the parts. -->
<section
  in:enter
  data-slot="empty-state"
  data-size={size}
  class={cn(
    compact
      ? 'flex flex-col items-center gap-1 px-4 py-6 text-center'
      : 'grid min-h-72 content-center justify-items-center gap-3 rounded-xl border p-8 text-center',
    className,
  )}
>
  <div class={compact ? 'contents' : 'flex flex-col items-center gap-3'}>
    <span
      class={cn(
        'flex items-center justify-center rounded-full bg-muted',
        compact ? 'mb-1 size-8 text-muted-foreground' : 'size-12 text-primary',
      )}
      aria-hidden="true"
    >
      <Icon class={compact ? 'size-4' : 'size-5'} />
    </span>
    <svelte:element this={tag} class={compact ? 'text-[15px] leading-5' : 'text-xl'}>{title}</svelte:element>
  </div>
  <div class={compact ? 'contents' : 'flex flex-col items-center gap-3'}>
    {#if description}
      <p class={cn('text-sm text-muted-foreground', compact ? 'max-w-sm' : 'max-w-md')}>
        {description}
      </p>
    {/if}
    {#if action}
      <Button
        onclick={action.onSelect}
        variant={compact ? 'outline' : 'default'}
        size={compact ? 'sm' : 'default'}
        class={compact ? 'mt-2' : undefined}
        data-part="empty-state-action"
      >
        <ActionIcon class="size-4" aria-hidden="true" />
        {action.label}
      </Button>
    {/if}
    {@render children?.()}
  </div>
</section>
