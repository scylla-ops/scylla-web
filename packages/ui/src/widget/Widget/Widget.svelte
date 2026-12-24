<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { LucideIcon } from '../../icon.ts';
  import { cn } from '../../utils/index.ts';
  import { widgetSpanStyle, type WidgetSize } from '../widget-size.ts';

  interface Props {
    size: WidgetSize;
    title: string;
    icon?: LucideIcon;
    /** A short text after the title: the period, the scope. */
    meta?: string;
    /** The right end of the header: a count, a state, or actions. */
    aside?: Snippet;
    /** The names of the colors of a chart: at the end of the header, or under it on the narrow grid. */
    legend?: Snippet;
    /** The header stays for the screen readers only: the content has its own title. */
    bare?: boolean;
    /** The controls of the edit mode of a dashboard, over the card. */
    editing?: Snippet;
    /** XS only: a chart at the right of the label and the value, at the full height. */
    side?: Snippet;
    class?: string;
    children: Snippet;
  }

  let {
    size,
    title,
    icon: Icon,
    meta,
    aside,
    legend,
    bare = false,
    editing,
    side,
    class: className,
    children,
  }: Props = $props();

  const titleId = $props.id();
  const compact = $derived(size === 'xs');
</script>

<section
  data-slot="widget"
  data-size={size}
  aria-labelledby={titleId}
  style={widgetSpanStyle(size)}
  class={cn(
    'relative flex min-h-0 min-w-0 overflow-clip rounded-2xl border bg-muted/30 p-3 text-foreground @3xl:p-4',
    'col-span-(--widget-columns) row-span-(--widget-rows) @3xl:col-span-(--widget-columns-wide) @3xl:row-span-(--widget-rows-wide)',
    compact ? 'flex-row items-center gap-3' : 'flex-col gap-2 @3xl:gap-3',
    className,
  )}
>
  <div class={cn('flex min-h-0 min-w-0 flex-col', compact ? 'flex-1 justify-center gap-1' : 'contents')}>
    <header
      class={cn(
        'flex min-w-0 shrink-0 items-center gap-2',
        compact ? 'h-4' : 'h-5',
        legend && '@max-3xl:h-auto @max-3xl:flex-col @max-3xl:items-stretch @max-3xl:gap-1',
        bare && 'sr-only',
      )}
    >
      <div class={cn('contents', legend && '@max-3xl:flex @max-3xl:h-5 @max-3xl:items-center @max-3xl:gap-2')}>
        {#if Icon}
          <Icon aria-hidden="true" class={cn('shrink-0 text-primary', compact ? 'size-3.5' : 'size-4')} />
        {/if}
        <h3
          id={titleId}
          class={cn('truncate', compact ? 'text-xs text-muted-foreground' : 'font-display text-[15px] font-medium')}
        >
          {title}
        </h3>
        {#if meta}
          <!-- One narrow column (a phone) has room for the title alone. -->
          <span class={cn('truncate text-xs text-muted-foreground', size === 's' && '@max-3xl:hidden')}>
            {meta}
          </span>
        {/if}
      </div>
      {#if aside}
        <div
          class={cn(
            'ml-auto flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground',
            compact && '@max-xs:hidden',
          )}
        >
          {@render aside()}
        </div>
      {/if}
      {#if legend}
        <div
          data-part="widget-legend"
          class="ml-auto flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground @max-3xl:ml-0 @max-3xl:flex-wrap @max-3xl:gap-x-3 @max-3xl:gap-y-0.5"
        >
          {@render legend()}
        </div>
      {/if}
    </header>
    <div data-part="widget-content" class={cn('flex min-h-0 min-w-0 flex-col', !compact && 'flex-1')}>
      {@render children()}
    </div>
  </div>
  {#if side && compact}
    <div data-part="widget-side" class="flex shrink-0 items-center self-stretch">
      {@render side()}
    </div>
  {/if}
  {#if editing}
    <div data-part="widget-editing" class="absolute inset-0 rounded-2xl">
      {@render editing()}
    </div>
  {/if}
</section>
