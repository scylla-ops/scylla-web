<script lang="ts">
  import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
  import { cn } from '@scylla/ui/utils';

  interface Props {
    count: string;
    /** The number and its word, e.g. "3 failed". */
    label: string;
    /** When the word shows: always, never, or where the container `card` has the room. */
    word?: 'always' | 'never' | 'room';
  }

  let { count, label, word = 'room' }: Props = $props();
</script>

<!-- Never a color alone: the icon and the number, with the word where there is room. The tooltip and a screen reader always give the word. -->
<span data-part="problem-count" data-hint={label} class="flex shrink-0 items-center gap-1 text-xs font-medium whitespace-nowrap">
  <TriangleAlertIcon aria-hidden="true" class="size-3.5 shrink-0 text-destructive" />
  <span class={cn(word === 'never' && 'sr-only', word === 'room' && '@max-[10rem]/card:sr-only')}>{label}</span>
  {#if word !== 'always'}
    <span aria-hidden="true" class={cn('tabular-nums', word === 'room' && '@min-[10rem]/card:hidden')}>{count}</span>
  {/if}
</span>
