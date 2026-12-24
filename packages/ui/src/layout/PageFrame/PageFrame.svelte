<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { cn } from '../../utils/index.ts';

  interface Props extends HTMLAttributes<HTMLDivElement> {
    /** `column`: one centered column of 896 px, for the settings, the forms and one entity. */
    width?: 'full' | 'column';
    /**
     * The page fills the view and has its own scroll area: a paged table, a log, an editor.
     * `--page-footer` is the height of its pagination, for a part that floats over the page.
     * `--page-float` is the room that the selection bar of a phone takes: the box in the scroll
     * area has it as its bottom padding.
     */
    fill?: boolean;
    children: Snippet;
  }

  let { width = 'full', fill = false, class: className, children, ...rest }: Props = $props();
</script>

<!-- Not a container and no transform: the page can hold `fixed` parts, as a selection bar. -->
<div
  {...rest}
  data-slot="page-frame"
  class={cn(
    'flex w-full flex-col',
    fill
      ? 'h-full min-h-0 gap-4 has-data-[slot=pagination-slot]:[--page-footer:3.25rem] has-data-[part=feature-header-selection-bar]:[--page-float:5rem]'
      : 'min-h-full shrink-0 gap-6 pb-20',
    width === 'column' && 'mx-auto max-w-4xl',
    className,
  )}
>
  {@render children()}
</div>
