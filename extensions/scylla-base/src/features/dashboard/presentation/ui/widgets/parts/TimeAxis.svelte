<script lang="ts">
  import { cn } from '@scylla/ui/utils';

  interface Props {
    /** The hours, in order, each with its place on the axis in percent. */
    marks: readonly { label: string; at: number }[];
  }

  let { marks }: Props = $props();
</script>

<!-- Each label is centered on its place; the first and the last one stay inside the axis. A narrow
  axis leaves out one label in two, then shows its two ends only. -->
<div class="@container">
  <div class="relative h-4 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
    {#each marks as mark, index (index)}
      {@const inside = index > 0 && index < marks.length - 1}
      <span
        class={cn(
          'absolute top-0',
          index > 0 && (inside ? '-translate-x-1/2' : '-translate-x-full'),
          inside && (index % 2 === 1 ? '@max-sm:hidden' : '@max-[12rem]:hidden'),
        )}
        style="left: {mark.at}%">{mark.label}</span>
    {/each}
  </div>
</div>
