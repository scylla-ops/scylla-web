<script lang="ts">
  import CheckIcon from '@lucide/svelte/icons/check';
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
  } from '../../primitives/index.ts';
  import { cn } from '../../utils/index.ts';
  import ColorGlyph from '../../data-display/ColorGlyph/ColorGlyph.svelte';
  import { focusableOnce, followOpenMenu, openContextMenu } from './context-menu.attachments.ts';
  import {
    CONTEXT_MENU_TARGET,
    isSubmenu,
    menuSections,
    type ContextMenuAction,
    type ContextMenuGroup,
    type ContextMenuSection,
    type Point,
  } from './context-menu.ts';

  interface Props {
    groups: readonly ContextMenuGroup[];
    /** The ancestor that opens the menu: the nearest one that matches this selector. */
    target?: string;
    open?: boolean;
    /** The name of the menu, e.g. the name of the item that it acts on. */
    label?: string;
    class?: string;
  }

  let {
    groups,
    target = CONTEXT_MENU_TARGET,
    open = $bindable(false),
    label,
    class: className,
  }: Props = $props();

  const sections = $derived(menuSections(groups));

  let anchor = $state<Point | null>(null);
  let scope = $state<HTMLElement | null>(null);
  let returnFocus: HTMLElement | null = null;

  // With no point (a menu open from its prop), the menu opens under its element.
  const customAnchor = $derived.by(() => {
    if (!anchor) return scope;
    const { x, y } = anchor;
    return { getBoundingClientRect: () => DOMRect.fromRect({ x, y, width: 0, height: 0 }) };
  });

  const opener = {
    canOpen: () => sections.length > 0,
    open: (point: Point, element: HTMLElement) => {
      const active = element.ownerDocument.activeElement;
      returnFocus = active instanceof HTMLElement ? active : null;
      anchor = point;
      open = true;
    },
    found: (element: HTMLElement | null) => (scope = element),
  };

  const close = () => (open = false);

  const onOpenChange = (next: boolean) => {
    if (!next) anchor = null;
  };

  // The focus goes back where it was, unless the action gave it to another part (a dialog).
  const restoreFocus = (event: Event) => {
    event.preventDefault();
    const element = returnFocus;
    returnFocus = null;
    const active = element?.ownerDocument.activeElement;
    const free = !active || active === element?.ownerDocument.body || !!active.closest('[role="menu"]');
    if (element?.isConnected && free) element.focus({ preventScroll: true });
  };

  // Tab closes the menu, and the browser then moves the focus from the element that gets it back.
  // After a right click, no element had the focus: Tab starts from the element of the menu.
  const onkeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Tab') return;
    if (scope && (!returnFocus || returnFocus === scope.ownerDocument.body)) {
      returnFocus = focusableOnce(scope);
    }
    close();
  };

  // On macOS and Linux, the menu opens on the press of the right button, or on Ctrl + click. The
  // release can then be on an item, which bits-ui selects for any button.
  const onpointerupcapture = (event: PointerEvent) => {
    if (event.button !== 0 || event.ctrlKey) event.preventDefault();
  };

  const WIDTH_CLASS = 'w-max max-w-68 min-w-58';
</script>

{#snippet actionItem(action: ContextMenuAction)}
  <DropdownMenuItem
    variant={action.variant}
    disabled={action.disabled}
    onSelect={action.onSelect}
    aria-current={action.checked ? 'true' : undefined}
  >
    {#if action.icon && action.iconColor}
      <ColorGlyph icon={action.icon} color={action.iconColor} />
    {:else if action.icon}
      <action.icon class="size-4" aria-hidden="true" />
    {/if}
    <span class="min-w-0 flex-1 truncate">{action.label}</span>
    {#if action.checked}
      <CheckIcon class="size-4" aria-hidden="true" />
    {:else if action.shortcut}
      <kbd class="ml-auto font-sans text-xs tracking-widest text-muted-foreground">
        {action.shortcut}
      </kbd>
    {/if}
  </DropdownMenuItem>
{/snippet}

{#snippet sectionList(list: readonly ContextMenuSection[], nested: boolean)}
  {#each list as section, index (index)}
    {#if index > 0}
      <DropdownMenuSeparator />
    {/if}
    {#if section.label}
      <div
        data-slot="context-menu-label"
        class="flex h-6 items-center px-2 text-xs font-medium text-muted-foreground"
      >
        {section.label}
      </div>
    {/if}
    {#each section.items as item, position (position)}
      {#if isSubmenu(item) && !nested}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger disabled={item.disabled}>
            {#if item.icon}
              <item.icon class="size-4" aria-hidden="true" />
            {/if}
            <span class="min-w-0 flex-1 truncate">{item.label}</span>
            {#if item.value}
              <span class="max-w-24 truncate text-xs text-muted-foreground">{item.value}</span>
            {/if}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent {onpointerupcapture} class={WIDTH_CLASS}>
            {@render sectionList(item.groups as ContextMenuSection[], true)}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      {:else if !isSubmenu(item)}
        {@render actionItem(item)}
      {/if}
    {/each}
  {/each}
{/snippet}

<span hidden {@attach openContextMenu(target, opener)}></span>

<DropdownMenu bind:open {onOpenChange}>
  {#if sections.length > 0}
    <DropdownMenuContent
      {customAnchor}
      side="bottom"
      align="start"
      sideOffset={2}
      sticky="always"
      preventScroll={false}
      onCloseAutoFocus={restoreFocus}
      {onkeydown}
      {onpointerupcapture}
      aria-label={label}
      data-slot="context-menu-content"
      class={cn(WIDTH_CLASS, 'outline-none', className)}
    >
      <span hidden {@attach followOpenMenu(scope, { isOpen: () => open, close })}></span>
      {@render sectionList(sections, false)}
    </DropdownMenuContent>
  {/if}
</DropdownMenu>
