<script lang="ts">
  import type { Snippet } from 'svelte';
  import { buttonVariants, PENDING_BUTTON_CLASS, type ButtonSize } from '../button/button-variants.ts';
  import { cn } from '../../utils/index.ts';

  interface Props {
    children: Snippet;
    isActive?: boolean;
    /**
     * There is no such page: a click does nothing. `aria-disabled`, not `disabled`: the button keeps
     * the focus when the person comes to the last page with the keyboard.
     */
    disabled?: boolean;
    size?: ButtonSize;
    class?: string;
    'aria-label'?: string;
    onclick?: (event: MouseEvent) => void;
  }

  let {
    children,
    isActive = false,
    disabled = false,
    size = 'icon',
    class: className,
    'aria-label': ariaLabel,
    onclick,
  }: Props = $props();
</script>

<!--
  A `<button>`, where shadcn's React original renders an `<a>` without an href.
  Nothing here navigates — the page is state, not a URL — and an anchor with no
  href is not a control to the accessibility tree, so it could not be found by
  role or reached by keyboard. The classes are unchanged, so it looks identical.
-->
<button
  type="button"
  aria-current={isActive ? 'page' : undefined}
  aria-label={ariaLabel}
  aria-disabled={disabled ? 'true' : undefined}
  data-slot="pagination-link"
  data-active={isActive}
  class={cn(
    buttonVariants({ variant: isActive ? 'outline' : 'ghost', size }),
    disabled && PENDING_BUTTON_CLASS.ghost,
    className,
  )}
  onclick={disabled ? undefined : onclick}
>
  {@render children()}
</button>
