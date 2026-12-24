<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { cn } from '../../utils/index.ts';
  import { enter } from '../../motion/enter.ts';
  import {
    badgeVariants,
    type BadgeSize,
    type BadgeTone,
    type BadgeVariant,
  } from './badge-variants.ts';

  type Props = HTMLAttributes<HTMLSpanElement> & {
    variant?: BadgeVariant;
    /** Read with `variant="tint"` only. */
    tone?: BadgeTone;
    size?: BadgeSize;
    children?: Snippet;
  };

  let {
    variant = 'default',
    tone,
    size,
    class: className,
    children,
    ...rest
  }: Props = $props();
</script>

<!--
  No `asChild`: the React original took one so a badge could become a link, and
  nothing in this codebase ever did. The `[a&]:hover:` arms in the variants are
  kept anyway — they are inert on a span and are what the day someone needs it
  will reach for, the same way `Button` grew an `href`.
-->
<span in:enter data-slot="badge" class={cn(badgeVariants({ variant, tone, size }), className)} {...rest}>
  {@render children?.()}
</span>
