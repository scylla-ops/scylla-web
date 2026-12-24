<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
  import { cn } from '../../utils/index.ts';
  import {
    buttonVariants,
    PENDING_BUTTON_CLASS,
    type ButtonSize,
    type ButtonVariant,
  } from './button-variants.ts';

  type Props = HTMLButtonAttributes &
    Pick<HTMLAnchorAttributes, 'href' | 'rel'> & {
      variant?: ButtonVariant;
      size?: ButtonSize;
      /**
       * Its call runs: the button looks disabled and a click does nothing, also for a submit. It is
       * `aria-disabled`, not `disabled`: a browser takes the focus off a button that becomes
       * disabled.
       */
      pending?: boolean;
      children?: Snippet;
      /** The rendered element, for the rare caller that has to focus it. */
      ref?: HTMLElement | null;
    };

  let {
    variant = 'default',
    size = 'default',
    class: className,
    href,
    pending = false,
    onclick,
    children,
    ref = $bindable(null),
    ...rest
  }: Props = $props();

  const refuse = (event: MouseEvent) => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const classes = $derived(
    cn(
      buttonVariants({ variant, size, className }),
      pending && PENDING_BUTTON_CLASS[variant ?? 'default'],
    ),
  );
  const busy = $derived(pending ? ({ 'aria-disabled': 'true', 'aria-busy': 'true' } as const) : {});
</script>

<!--
  `href` replaces React's `asChild` + Radix `Slot`, which has no Svelte
  equivalent. It covers the only use the codebase makes of it — a button that is
  really a link — and renders a real anchor, which is what a screen reader and a
  middle-click both need.
-->
{#if href}
  <a
    bind:this={ref}
    {href}
    data-slot="button"
    data-variant={variant}
    data-size={size}
    class={classes}
    {...rest as HTMLAnchorAttributes}
    {...busy}
    onclick={(pending ? refuse : onclick) as HTMLAnchorAttributes['onclick']}
  >
    {@render children?.()}
  </a>
{:else}
  <button
    bind:this={ref}
    data-slot="button"
    data-variant={variant}
    data-size={size}
    class={classes}
    {...rest}
    {...busy}
    onclick={pending ? refuse : onclick}
  >
    {@render children?.()}
  </button>
{/if}
