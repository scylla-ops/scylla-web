<script lang="ts">
  import type { Snippet } from 'svelte';
  import EllipsisIcon from '@lucide/svelte/icons/ellipsis';
  import {
    buttonVariants,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from '../../primitives/index.ts';
  import { t } from '../../i18n/lingui.adapter.svelte.ts';
  import { cn } from '../../utils/index.ts';
  import { rowActionsMessages } from './row-actions.messages.ts';

  interface Props {
    /** What the first column of the row shows. It is in the name of the menu button. */
    name: string;
    /** The main action of the row: one `IconButton`. */
    primary?: Snippet;
    /** The items of the menu: `DropdownMenuItem` and `DropdownMenuSeparator`. */
    children?: Snippet;
    /** False: this row has no item. An empty box keeps the place of the button. */
    menu?: boolean;
    /** The width of the menu. */
    menuClass?: string;
    class?: string;
  }

  let {
    name,
    primary,
    children,
    menu = true,
    menuClass = 'w-48',
    class: className,
  }: Props = $props();
</script>

<div data-slot="row-actions" class={cn('flex items-center justify-end gap-1', className)}>
  {@render primary?.()}
  {#if menu}
    <DropdownMenu>
      <!-- A click on the button does not go to the row: the row does not become selected. -->
      <DropdownMenuTrigger
        data-part="row-actions-menu"
        class={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'size-8 rounded-full')}
        onclick={(event: MouseEvent) => event.stopPropagation()}
      >
        <EllipsisIcon class="size-4" aria-hidden="true" />
        <span class="sr-only">{t(rowActionsMessages.actionsFor(name))}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" class={menuClass}>
        {@render children?.()}
      </DropdownMenuContent>
    </DropdownMenu>
  {:else}
    <span class="size-8 shrink-0" aria-hidden="true"></span>
  {/if}
</div>
