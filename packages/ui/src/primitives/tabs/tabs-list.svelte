<script lang="ts">
  import { Tabs as TabsPrimitive } from 'bits-ui';
  import { cn } from '../../utils/index.ts';
  import { SCROLL_ROW_CLASS, scrollRow } from '../../layout/scroll-row.attachments.ts';

  let { class: className, ...rest }: TabsPrimitive.ListProps = $props();
</script>

<TabsPrimitive.List
  data-slot="tabs-list"
  class={cn(
    // From the start on a phone: a centered row that is too wide hides its first tabs.
    'relative bg-muted text-muted-foreground inline-flex h-8 w-fit items-center justify-center rounded-lg p-[3px] max-sm:justify-start max-sm:overflow-x-auto',
    SCROLL_ROW_CLASS,
    className,
  )}
  {...rest}
  {@attach scrollRow}
/>
