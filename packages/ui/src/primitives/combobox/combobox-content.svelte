<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Combobox as ComboboxPrimitive } from 'bits-ui';
  import { cn } from '../../utils/index.ts';
  import { MENU_COLLISION_PADDING } from '../menu-collision.ts';

  type Props = ComboboxPrimitive.ContentProps & { children?: Snippet };

  // On a phone the list has the width of its field; on a larger screen, a long option widens it.
  let {
    class: className,
    align = 'start',
    collisionPadding = MENU_COLLISION_PADDING,
    children,
    ...rest
  }: Props = $props();
</script>

<ComboboxPrimitive.Portal>
  <ComboboxPrimitive.Content
    data-slot="combobox-content"
    {align}
    {collisionPadding}
    class={cn(
      'bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 relative z-50 max-h-[min(20rem,var(--bits-combobox-content-available-height))] max-w-[calc(100vw-1rem)] min-w-[8rem] max-sm:w-(--bits-combobox-anchor-width) origin-(--bits-floating-transform-origin) overflow-x-hidden overflow-y-auto rounded-xl border shadow-lg',
      'data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1',
      className,
    )}
    {...rest}
  >
    <ComboboxPrimitive.Viewport
      class="w-full min-w-[var(--bits-combobox-anchor-width)] max-sm:min-w-0 scroll-my-1 p-1"
    >
      {@render children?.()}
    </ComboboxPrimitive.Viewport>
  </ComboboxPrimitive.Content>
</ComboboxPrimitive.Portal>
