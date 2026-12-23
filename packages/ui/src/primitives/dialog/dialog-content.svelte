<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Dialog as DialogPrimitive } from 'bits-ui';
  import XIcon from '@lucide/svelte/icons/x';
  import { cn } from '../../utils/index.ts';
  import { t } from '../../i18n/lingui.adapter.svelte.ts';
  import DialogOverlay from './dialog-overlay.svelte';
  import { dialogMessages } from './dialog.messages.ts';
  import { CENTERED_DIALOG_CLASS, CLOSING_LAYER_CLASS } from './dialog-variants.ts';

  type Props = DialogPrimitive.ContentProps & {
    children?: Snippet;
    /** Classes of the backdrop, e.g. a `z-` above a layer that covers the dialog's own. */
    overlayClass?: string;
    /** Turns the close button off. It keeps its place and its size. */
    closeDisabled?: boolean;
  };

  let {
    class: className,
    overlayClass,
    closeDisabled = false,
    children,
    onOpenAutoFocus,
    ref = $bindable(null),
    ...rest
  }: Props = $props();

  /**
   * Puts the caret in the first field, the way Radix did.
   *
   * Radix's focus scope focused the first *tabbable* element in the content;
   * bits-ui focuses the content element itself, so a form dialog opened with
   * nothing focused and the user had to tab into it. `ScyllaForm` marks its
   * first input `autofocus`, and this honours it — when nothing asks,
   * bits-ui's own default stands.
   */
  const focusFirstField = (event: Event) => {
    onOpenAutoFocus?.(event);
    if (event.defaultPrevented) return;

    const first = ref?.querySelector<HTMLElement>('[autofocus]');
    if (!first) return;

    event.preventDefault();
    first.focus();
  };
</script>

<!--
  The element comes from `child`: then bits-ui unlocks the page (`pointer-events`
  of `<body>`) when the dialog closes, not when its exit animation ends.
-->
<DialogPrimitive.Portal>
  <DialogOverlay class={overlayClass} />
  <DialogPrimitive.Content
    bind:ref
    onOpenAutoFocus={focusFirstField}
    data-slot="dialog-content"
    class={cn(
      CENTERED_DIALOG_CLASS,
      CLOSING_LAYER_CLASS,
      // A card at each width: 16 px from each side of a phone. `100%` of a fixed box is the view
      // without its scroll bar, where `left: 50%` centers it; `100vw` counts the scroll bar.
      // One column that never grows with its content, and a text that breaks a word with no space (an
      // address, a name): the title, the text and the buttons stay in the card.
      'grid grid-cols-[minmax(0,1fr)] break-words w-[calc(100%-2rem)] max-w-lg gap-4 max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-lg',
      className,
    )}
    {...rest}
  >
    {#snippet child({ props })}
      <div {...props}>
        {@render children?.()}
        <DialogPrimitive.Close
          disabled={closeDisabled}
          class="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-foreground focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-30"
        >
          <XIcon class="h-4 w-4" />
          <!-- The only accessible name this control has: the icon carries none. -->
          <span class="sr-only">{t(dialogMessages.close)}</span>
        </DialogPrimitive.Close>
      </div>
    {/snippet}
  </DialogPrimitive.Content>
</DialogPrimitive.Portal>
