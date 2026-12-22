<script lang="ts">
  import type { Snippet } from 'svelte';
  import { DropdownMenu as DropdownMenuPrimitive } from 'bits-ui';
  import { cn } from '../../utils/index.ts';

  type Props = DropdownMenuPrimitive.ContentProps & { children?: Snippet };

  let {
    class: className,
    sideOffset = 4,
    // The least room to each edge of the window. The shadow goes 20 px below the menu.
    collisionPadding = { top: 8, right: 8, bottom: 20, left: 8 },
    children,
    onOpenAutoFocus,
    ref = $bindable(null),
    ...rest
  }: Props = $props();

  // As Radix: focus the menu, not its first tabbable control, which would open that control's tooltip.
  // A field marked `autofocus` is the exception: the user types in it.
  const focusMenu = (event: Event) => {
    onOpenAutoFocus?.(event);
    if (event.defaultPrevented) return;

    event.preventDefault();
    (ref?.querySelector<HTMLElement>('[autofocus]') ?? ref)?.focus({ preventScroll: true });
  };
</script>

<DropdownMenuPrimitive.Portal>
  <DropdownMenuPrimitive.Content
    bind:ref
    onOpenAutoFocus={focusMenu}
    data-slot="dropdown-menu-content"
    {sideOffset}
    {collisionPadding}
    class={cn(
      // `--radix-dropdown-menu-content-*` become bits-ui's own names. Miss one
      // and the panel animates from the wrong corner, silently.
      'bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 relative z-50 max-h-(--bits-dropdown-menu-content-available-height) min-w-[8rem] origin-(--bits-floating-transform-origin) overflow-x-hidden overflow-y-auto rounded-xl border p-1 shadow-lg',
      className,
    )}
    {...rest}
  >
    {@render children?.()}
  </DropdownMenuPrimitive.Content>
</DropdownMenuPrimitive.Portal>
