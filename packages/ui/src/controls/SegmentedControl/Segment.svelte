<script lang="ts">
  import { ToggleGroupItem } from '../../primitives/index.ts';
  import { cn } from '../../utils/index.ts';
  import { createCountRoll } from '../../motion/count-roll.ts';
  import { fadeIn } from '../../motion/enter.ts';
  import type { SegmentedOption, SegmentedSize } from './segmented-control.ts';

  interface Props {
    option: SegmentedOption;
    size: SegmentedSize;
    iconOnly: boolean;
    class?: string;
  }

  let { option, size, iconOnly, class: className }: Props = $props();

  const counted = $derived(option.count !== undefined);
  // A reserved chip with no count yet keeps its room, invisible.
  const chipped = $derived(counted || option.reserveCount !== undefined);
  // The label of an icon-only segment is its name and its tooltip.
  /** An option with nothing in it: its dot and its count fade, and its label stays readable. */
  const faded = $derived(
    option.count === 0 && 'group-data-[state=off]/segment:opacity-45',
  );
  const labelHidden = $derived(iconOnly && !!option.icon);
  const { rollIn, rollOut, pulse } = createCountRoll(() => option.count ?? 0);

  /** The label fades in when it has room again. A label that hides has nothing to show. */
  const showLabel = (node: Element) => (labelHidden ? { duration: 0 } : fadeIn(node));
</script>

<ToggleGroupItem
  value={option.value}
  data-hint={labelHidden ? option.label : undefined}
  class={cn(
    'group/segment relative h-auto gap-1.5 rounded-full py-1 font-medium text-muted-foreground',
    'transition-colors duration-200 motion-reduce:duration-150',
    'hover:bg-transparent hover:text-foreground data-[state=off]:hover:bg-foreground/5',
    'data-[state=on]:bg-transparent data-[state=on]:text-foreground',
    'focus-visible:ring-2 focus-visible:ring-ring',
    size === 'sm'
      ? 'px-2.5 text-xs'
      : ['text-sm', option.dot || chipped ? 'pl-2.5' : 'pl-3', chipped ? 'pr-1.5' : 'pr-3'],
    // The height of the label line stays: the track keeps its height.
    labelHidden && (size === 'sm' ? 'min-h-6 px-2' : 'min-h-7 px-2.5'),
    className,
  )}
>
  {#if option.dot}
    <span
      aria-hidden="true"
      class={cn(
        'relative size-1.5 shrink-0 rounded-full transition-opacity duration-200 motion-reduce:duration-150',
        faded,
        option.dot.color,
        option.dot.hollow ? 'border-[1.5px] border-current' : 'bg-current',
      )}
    >
      {#if option.dot.pulse}
        {#key option.count}
          <span
            class="pointer-events-none absolute top-1/2 left-1/2 size-1.5 -translate-1/2 rounded-full border-[1.5px] border-current opacity-0"
            in:pulse
          ></span>
        {/key}
      {/if}
    </span>
  {/if}
  {#if option.icon}<option.icon class="size-3.5" />{/if}
  <!-- A label that comes back fades in. Only the opacity moves: the segment takes its new width at
       once, as the caller changes `iconOnly` while a pane is resized. -->
  {#key labelHidden}
    <span
      class={cn(labelHidden && 'sr-only')}
      in:showLabel
    >
      {option.label}
    </span>
  {/key}
  {#if chipped}
    <!-- The chip never makes the segment taller: 18 px in the line of 20 px, 16 px in `sm`. -->
    <span
      aria-hidden="true"
      data-part="segmented-count"
      class={cn(
        'inline-grid place-items-center overflow-hidden rounded-full font-mono text-xs tabular-nums transition-[background-color,opacity] duration-200 group-data-[state=on]/segment:bg-foreground/8 motion-reduce:duration-150',
        size === 'sm' ? 'h-4 min-w-4 px-1' : 'h-[18px] min-w-[18px] px-[5px]',
        !counted && 'invisible',
        faded,
      )}
    >
      {#if option.reserveCount !== undefined}
        <span class="invisible col-start-1 row-start-1">{option.reserveCount}</span>
      {/if}
      {#if counted}
        {#key option.count}
          <span class="col-start-1 row-start-1" in:rollIn out:rollOut>{option.count}</span>
        {/key}
      {/if}
    </span>
    {#if counted}<span class="sr-only">{option.count}</span>{/if}
  {/if}
</ToggleGroupItem>
