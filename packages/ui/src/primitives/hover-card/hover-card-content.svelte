<script lang="ts">
  import { LinkPreview as HoverCardPrimitive } from 'bits-ui';
  import { cn } from '../../utils/index.ts';
  import { MENU_COLLISION_PADDING } from '../menu-collision.ts';

  let {
    class: className,
    sideOffset = 4,
    align = 'center',
    collisionPadding = MENU_COLLISION_PADDING,
    ...rest
  }: HoverCardPrimitive.ContentProps = $props();
</script>

<HoverCardPrimitive.Portal>
  <HoverCardPrimitive.Content
    data-slot="hover-card-content"
    {sideOffset}
    {align}
    {collisionPadding}
    class={cn(
      'bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 w-64 origin-(--bits-floating-transform-origin) rounded-md border p-4 shadow-md outline-hidden',
      className,
    )}
    {...rest}
  />
</HoverCardPrimitive.Portal>
