<script lang="ts">
  import type { Snippet } from 'svelte';
  import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
  } from '../../primitives/index.ts';
  import ScreenStack from '../../layout/ScreenStack/ScreenStack.svelte';
  import { createScreenStack } from '../../layout/ScreenStack/screen-stack.state.svelte.ts';
  import { dialogHoldStore, toRune } from '../../stores/index.ts';
  import { overscrollGlow } from '../../motion/overscroll.attachments.ts';
  import { keepFocusAboveFooter } from './focus-above-footer.attachments.ts';
  import { cn } from '../../utils/index.ts';

  interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title?: string;
    description?: string;
    /** Replaces the title and the description, for a header with more than text. */
    header?: Snippet;
    /**
     * `false`: no close button, and Escape or a click outside does nothing. `'button'`: only the
     * close button closes it, for a dialog that a stray Escape or click must not lose. A dialog
     * where the person typed is `'button'` by itself.
     */
    dismissible?: boolean | 'button';
    /**
     * While a call of the dialog runs: the close button is off in its place, and Escape and a
     * click outside do nothing. The dialog stays open until the call ends, so its result (a secret
     * shown once) is not lost. The caller turns off its own Cancel and Back.
     */
    busy?: boolean;
    /**
     * For a dialog whose content changes size (tabs, states) between known sizes: the height of its
     * largest state, in rem. The dialog keeps that height (up to the screen); under 640 px it
     * takes the height of the screen, less 16 px at the bottom. Every dialog keeps its top edge at
     * one place, so what is under the pointer never moves.
     */
    stable?: number;
    /**
     * Gives the content a second screen (`ScreenStack`), which slides in over it and keeps the
     * size of the dialog: an `IconField` in it opens its editor there. Escape goes back first.
     * With `stable`, the screens take the free height and the main screen is the column, so the
     * footer stays at the bottom.
     */
    screens?: boolean;
    /**
     * The width from 640 px up: `md` 448 px (a message or one choice), `lg` 512 px (a form, the
     * default), `xl` 576 px (a form with a wide part), `2xl` 672 px (two columns, code), `4xl`
     * 896 px (a work surface with panes). Never a `max-w-` class.
     */
    size?: 'md' | 'lg' | 'xl' | '2xl' | '4xl';
    class?: string;
    /** Classes of the backdrop. */
    overlayClass?: string;
    /** Built again at each opening, so a form in it starts empty. */
    children: Snippet;
    [dataAttribute: `data-${string}`]: unknown;
  }

  let {
    open,
    onOpenChange,
    title,
    description,
    header,
    dismissible = true,
    busy = false,
    stable,
    screens = false,
    size = 'lg',
    class: className,
    overlayClass,
    children,
    ...rest
  }: Props = $props();

  /**
   * The top edge never depends on the height. With `stable`, it is where a dialog of the largest
   * state is centered, so a smaller one grows down from it. Without, it is a fixed gap from the
   * top, and only the bottom moves when the content changes. The body scrolls in the room left.
   * With `stable`, the two heights go to the classes as variables: a style has no media query.
   */
  const stableStyle = $derived.by(() => {
    const top = stable === undefined ? 'max(1rem, 10dvh)' : `max(1rem, calc(50dvh - ${stable / 2}rem))`;
    // The bottom edge stays 16 px or more above the bottom of the screen, also with `stable`.
    const room = `calc(100dvh - ${top} - 1rem)`;
    return stable === undefined
      ? `top: ${top}; max-height: ${room};`
      : `top: ${top}; max-height: ${room}; --dialog-room: ${room}; --dialog-stable: min(${stable}rem, ${room});`;
  });

  // Literal class names: Tailwind reads them as plain text.
  const SIZE_CLASS = {
    md: 'sm:max-w-md',
    lg: 'sm:max-w-lg',
    xl: 'sm:max-w-xl',
    '2xl': 'sm:max-w-2xl',
    '4xl': 'sm:max-w-4xl',
  } as const;

  let openings = 0;
  const opening = $derived(open ? ++openings : openings);

  /**
   * The opening where the person typed: from the first character, Escape and a click outside do
   * nothing, so the text is not lost. The text of a search is not kept, thus it holds nothing.
   */
  let typedAt = $state(0);
  const SEARCH = 'input[type=search], [data-slot=command-input]';
  const holdTypedText = (event: Event) => {
    const field = event.target;
    if (!(field instanceof HTMLElement) || field.matches(SEARCH)) return;
    if (field.matches('input[type=checkbox], input[type=radio]')) return;
    typedAt = opening;
  };

  const hold = toRune(dialogHoldStore);
  const held = $derived(hold().held);

  const stack = createScreenStack();

  // The glow at the end of the body, above the sticky footer.
  let contentEl = $state<HTMLElement | null>(null);
  $effect(() => (contentEl ? overscrollGlow({ edges: 'bottom', size: 'dialog' })(contentEl) : undefined));

  const keepOpen = (event: Event) => {
    const { held: holding, onBlocked } = dialogHoldStore.getState();
    if (holding || busy || dismissible !== true || typedAt === opening) event.preventDefault();
    if (holding) onBlocked?.();
  };
</script>

{#snippet content()}
  {#if header}
    {@render header()}
  {:else if title}
    <DialogHeader>
      <DialogTitle>{title}</DialogTitle>
      {#if description}
        <DialogDescription>{description}</DialogDescription>
      {/if}
    </DialogHeader>
  {/if}
  {#key opening}
    {@render children()}
  {/key}
{/snippet}

<Dialog {open} {onOpenChange}>
  <DialogContent
    bind:ref={contentEl}
    {@attach keepFocusAboveFooter}
    {...rest}
    data-size={size}
    style={stableStyle}
    {overlayClass}
    class={cn(
      (held || dismissible === false) && '[&>button]:hidden',
      held && '[&_[data-dialog-dismiss]]:hidden',
      'translate-y-0 content-start',
      SIZE_CLASS[size],
      // A stable dialog is a column: the body takes the free height, so the footer stays at the
      // bottom, and the buttons keep one place in every state. Under 640 px the card is narrower
      // and its content taller than `stable` (measured at 1280 px): it takes all the room, so its
      // bottom edge too stays at one place, 16 px above the bottom of the screen.
      stable !== undefined &&
        'flex flex-col min-h-(--dialog-room) sm:min-h-(--dialog-stable) [&>[data-slot=icon-picker]]:flex-1 [&_[data-slot=dialog-footer]]:mt-auto',
      // The actions stay in view when the body scrolls.
      '[&_[data-slot=dialog-footer]]:sticky [&_[data-slot=dialog-footer]]:bottom-[-1.5rem] [&_[data-slot=dialog-footer]]:-mb-6 [&_[data-slot=dialog-footer]]:bg-card [&_[data-slot=dialog-footer]]:pb-6 [&_[data-slot=dialog-footer]]:pt-2',
      className,
    )}
    trapFocus={!held}
    closeDisabled={busy}
    oninput={holdTypedText}
    onEscapeKeydown={event => {
      // On a second screen, Escape goes back to the main one.
      if (stack.screen) {
        event.preventDefault();
        stack.back();
      } else {
        keepOpen(event);
      }
    }}
    onInteractOutside={keepOpen}
  >
    {#if screens && stable === undefined}
      <!-- The main screen keeps the column of the dialog. -->
      <ScreenStack {stack} mainClass="grid grid-cols-[minmax(0,1fr)] gap-4">
        {@render content()}
      </ScreenStack>
    {:else if screens}
      <!-- The screens take the free height of the stable column, and the main screen is a column
           too: its footer stays at the bottom in each state. -->
      <ScreenStack
        {stack}
        class="flex-1 [&>[data-screen=main]]:flex [&>[data-screen=main]]:flex-col [&>[data-screen=main]]:self-stretch"
        mainClass="flex flex-1 flex-col gap-4"
      >
        {@render content()}
      </ScreenStack>
    {:else}
      {@render content()}
    {/if}
  </DialogContent>
</Dialog>
