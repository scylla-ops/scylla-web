<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLTableAttributes } from 'svelte/elements';
  import { cn } from '../../utils/index.ts';
  import { setTableDensity, type TableDensity } from './table-density.ts';

  type Props = HTMLTableAttributes & { density?: TableDensity; children?: Snippet };

  let { class: className, density = 'default', children, ...rest }: Props = $props();

  // The parts read it and choose their base classes, thus a class of the caller still wins.
  setTableDensity(() => density);
</script>

<!-- Separate borders: the corners of a cell do not round when they collapse. The negative
  margin takes back the spacing above the header and under the last row. -->
<table
  data-slot="table"
  data-density={density}
  class={cn(
    density === 'compact'
      ? 'w-full text-sm'
      : '-my-0.5 w-full border-separate border-spacing-y-0.5 text-sm',
    className,
  )}
  {...rest}
>
  {@render children?.()}
</table>
