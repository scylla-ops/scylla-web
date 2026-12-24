<script lang="ts" generics="T extends string">
  import { ToggleGroup } from '../../primitives/index.ts';
  import { cn } from '../../utils/index.ts';
  import { SCROLL_ROW_CLASS, scrollRow } from '../../layout/scroll-row.attachments.ts';
  import Segment from './Segment.svelte';
  import type { SegmentedOption, SegmentedSize } from './segmented-control.ts';
  import { followSelection } from './thumb.attachments.svelte.ts';

  interface Props {
    value: T;
    options: readonly SegmentedOption<T>[];
    onChange: (value: T) => void;
    'aria-label'?: string;
    'aria-labelledby'?: string;
    size?: SegmentedSize;
    /** Equal columns over the full width. */
    fill?: boolean;
    /**
     * Only the icon of each option that has one: the label stays the name of the segment, and
     * shows as its tooltip. For a container too narrow for the labels.
     */
    iconOnly?: boolean;
    class?: string;
    itemClass?: string;
  }

  let {
    value,
    options,
    onChange,
    size = 'default',
    fill = false,
    iconOnly = false,
    class: className,
    itemClass,
    ...aria
  }: Props = $props();
</script>

<!-- One choice out of a few. The thumb under the selected segment moves to the new one. -->
<ToggleGroup
  type="single"
  spacing={0.5}
  bind:value={
    () => value,
    // A click on the selected segment empties the group: the choice stays.
    (next: string) => {
      if (next && next !== value) onChange(next as T);
    }
  }
  class={cn(
    // With no room, the segments scroll on their one line, at each width of the window.
    'relative w-fit max-w-full overflow-x-auto rounded-full bg-muted p-0.5 sm:shrink-0',
    SCROLL_ROW_CLASS,
    fill && 'grid w-full auto-cols-fr grid-flow-col max-sm:auto-cols-[minmax(max-content,1fr)]',
    className,
  )}
  {...aria}
  {@attach scrollRow}
>
  <span
    aria-hidden="true"
    data-part="segmented-thumb"
    class="pointer-events-none absolute top-0 left-0 rounded-full bg-background shadow-xs ring-1 ring-foreground/6 ring-inset"
    {@attach followSelection(() => value)}
  ></span>
  {#each options as option (option.value)}
    <Segment {option} {size} {iconOnly} class={itemClass} />
  {/each}
</ToggleGroup>
