<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Select as SelectPrimitive } from 'bits-ui';
  import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
  import { cn } from '../../utils/index.ts';

  type Props = SelectPrimitive.TriggerProps & {
    size?: 'sm' | 'default';
    children?: Snippet;
  };

  let { class: className, size = 'default', children, ...rest }: Props = $props();
</script>

<!--
  `role="combobox"` is ours, not bits-ui's. It already sets every other piece of
  the pattern on this button — `aria-haspopup="listbox"`, `aria-expanded`,
  `aria-activedescendant` — but leaves the role off, so the control announces as
  a plain button and no test can find it by the role its behaviour advertises.
  Radix set it; this restores it.

  The value is a flex row only with an element in it (an icon): a text alone in a flex row has no
  ellipsis, and the browser cuts it in a letter.
-->
<SelectPrimitive.Trigger
  data-slot="select-trigger"
  data-size={size}
  role="combobox"
  class={cn(
    "border-border data-placeholder:text-muted-foreground [&_svg:not([class*='text-'])]:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive flex w-fit items-center justify-between gap-2 rounded-lg border bg-transparent px-3 py-2 text-sm whitespace-nowrap shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50 data-[size=default]:h-8 data-[size=sm]:h-7 *:data-[slot=select-value]:min-w-0 *:data-[slot=select-value]:truncate *:data-[slot=select-value]:has-[>*]:flex *:data-[slot=select-value]:has-[>*]:items-center *:data-[slot=select-value]:has-[>*]:gap-2 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    className,
  )}
  {...rest}
>
  {@render children?.()}
  <!-- Radix wrapped this in `Select.Icon asChild`; bits-ui has no such part, and
       the icon needs nothing from the primitive beyond being inside the trigger. -->
  <ChevronDownIcon class="size-4 opacity-50" />
</SelectPrimitive.Trigger>
