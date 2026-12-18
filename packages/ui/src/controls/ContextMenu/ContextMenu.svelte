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
  import { followOpenMenu, openContextMenu } from './context-menu.attachments.ts';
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

  // With no point (a menu open from its prop), the menu opens beside its element.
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

  // Tab leaves the menu, as in the menu of the browser.
  const onkeydown = (event: KeyboardEvent) => {
    if (event.key === 'Tab') close();
  };

  const ITEM_CLASS = 'h-7 gap-2 rounded-md px-2 py-0';
</script>

{#snippet labelOf(action: ContextMenuAction)}
  {action.label}{action.dialog ? '…' : ''}
{/snippet}

{#snippet actionItem(action: ContextMenuAction)}
  <DropdownMenuItem
    variant={action.variant}
    disabled={action.disabled}
    onSelect={action.onSelect}
    aria-current={action.checked ? 'true' : undefined}
    class={ITEM_CLASS}
  >
    {#if action.icon}
      <action.icon class="size-3.5" aria-hidden="true" />
    {/if}
    <span class="min-w-0 flex-1 truncate">{@render labelOf(action)}</span>
    {#if action.checked}
      <CheckIcon class="size-3.5" aria-hidden="true" />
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
          <DropdownMenuSubTrigger disabled={item.disabled} class={ITEM_CLASS}>
            {#if item.icon}
              <item.icon class="size-3.5" aria-hidden="true" />
            {/if}
            <span class="min-w-0 flex-1 truncate">{item.label}</span>
            {#if item.value}
              <span class="max-w-24 truncate text-xs text-muted-foreground">{item.value}</span>
            {/if}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent sideOffset={4} class="w-max max-w-68 min-w-58 rounded-lg p-1 shadow-md">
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
      side="right"
      align="start"
      sideOffset={2}
      preventScroll={false}
      onCloseAutoFocus={restoreFocus}
      {onkeydown}
      aria-label={label}
      data-slot="context-menu-content"
      class={cn('w-max max-w-68 min-w-58 rounded-lg p-1 shadow-md outline-none', className)}
    >
      <span hidden {@attach followOpenMenu(scope, close)}></span>
      {@render sectionList(sections, false)}
    </DropdownMenuContent>
  {/if}
</DropdownMenu>
