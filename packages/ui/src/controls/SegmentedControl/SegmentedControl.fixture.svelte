<script lang="ts">
  import SegmentedControl from './SegmentedControl.svelte';
  import type { SegmentedOption, SegmentedSize } from './segmented-control.ts';

  interface Props {
    options: readonly SegmentedOption[];
    initial: string;
    onChange?: (value: string) => void;
    fill?: boolean;
    iconOnly?: boolean;
    size?: SegmentedSize;
  }

  let { options, initial, onChange, fill, iconOnly, size }: Props = $props();

  // svelte-ignore state_referenced_locally
  let value = $state(initial);
</script>

<SegmentedControl
  {value}
  {options}
  {fill}
  {iconOnly}
  {size}
  aria-label="Status"
  onChange={next => {
    value = next;
    onChange?.(next);
  }}
/>
