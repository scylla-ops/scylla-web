<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { LucideIcon } from '../../icon.ts';
  import { Tooltip, TooltipContent, TooltipTrigger } from '../../primitives/index.ts';
  import { cn } from '../../utils/index.ts';
  import ChartDataButton from '../ChartData/ChartDataButton.svelte';
  import type { ChartData } from '../ChartData/chart-data.ts';
  import WidgetHeaderLine from './WidgetHeaderLine.svelte';
  import { widgetSpanStyle, type WidgetSize } from '../widget-size.ts';

  interface Props {
    size: WidgetSize;
    title: string;
    /** One word for the title of the size `xs` on the narrow grid. The name of the widget stays `title`. */
    shortTitle?: string;
    icon?: LucideIcon;
    /** A short text after the title: the period, the scope. With no room, it goes away whole. */
    meta?: string;
    /** The right end of the header: a count or a state, with no control. With no room, it goes away whole. */
    aside?: Snippet;
    /** A control at the right end of the header: it always shows, and a long title is cut. */
    action?: Snippet;
    /**
     * The values of the chart that the content draws, as a table: a button at the end of the header
     * opens it. Give it while the chart shows. In `xs`, the header has no room: `side` is the
     * button. A `bare` widget puts a `ChartDataButton` in its own header.
     */
    data?: ChartData;
    /** The names of the colors of a chart, in place of `aside`. With no room, they go under the title. */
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
    shortTitle,
    icon: Icon,
    meta,
    aside,
    action,
    data,
    legend,
    bare = false,
    editing,
    side,
    class: className,
    children,
  }: Props = $props();

  const titleId = $props.id();

  let titleCut = $state(false);
  /** A cut title takes the focus and has a tooltip. A whole title is plain text. */
  const watchTitle = (heading: HTMLElement) => {
    const text = document.createRange();
    const observer = new ResizeObserver(() => {
      text.selectNodeContents(heading);
      titleCut = text.getBoundingClientRect().width > heading.clientWidth + 0.5;
    });
    observer.observe(heading);
    return () => observer.disconnect();
  };
  const compact = $derived(size === 'xs');
  const shownData = $derived(compact || bare ? undefined : data);
  const short = $derived(compact && shortTitle && shortTitle !== title ? shortTitle : undefined);
</script>

{#snippet titleText()}
  {#if short}
    <span class="@3xl:hidden">{short}</span><span class="@max-3xl:hidden">{title}</span>
  {:else}
    {title}
  {/if}
{/snippet}

{#snippet actions()}
  {#if shownData}
    <ChartDataButton {title} data={shownData} />
  {/if}
  {@render action?.()}
{/snippet}

{#snippet lead()}
  {#if Icon}
    <Icon aria-hidden="true" class={cn('shrink-0 text-primary', compact ? 'size-3.5' : 'size-4')} />
  {/if}
  <h3
    id={titleId}
    aria-label={short && title}
    {@attach bare ? undefined : watchTitle}
    class={cn('min-w-0 truncate', compact ? 'text-xs text-muted-foreground' : 'font-display text-base leading-5 font-medium', size === 's' && '@max-3xl:text-sm')}
  >
    {#if titleCut && !bare}
      <Tooltip>
        <TooltipTrigger>
          {#snippet child({ props })}
            <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
            <span {...props} tabindex="0" class="block truncate rounded-xs -outline-offset-2">{@render titleText()}</span>
          {/snippet}
        </TooltipTrigger>
        <TooltipContent>{title}</TooltipContent>
      </Tooltip>
    {:else}
      {@render titleText()}
    {/if}
  </h3>
{/snippet}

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
    <header class={cn('min-w-0 shrink-0', bare && 'sr-only')}>
      <WidgetHeaderLine {lead} {meta} aside={legend ?? aside} action={shownData || action ? actions : undefined} height={compact ? 'h-4' : 'h-5'} wraps={!!legend} />
    </header>
    <div data-part="widget-content" class={cn('flex min-h-0 min-w-0 flex-col', !compact && 'flex-1')}>
      {@render children()}
    </div>
  </div>
  {#if side && compact}
    <div data-part="widget-side" class="flex shrink-0 items-center self-stretch @max-lg:hidden">
      {#if data}
        <ChartDataButton {title} {data}>{@render side()}</ChartDataButton>
      {:else}
        {@render side()}
      {/if}
    </div>
  {/if}
  {#if editing}
    <div data-part="widget-editing" class="absolute inset-0 rounded-2xl">
      {@render editing()}
    </div>
  {/if}
</section>
