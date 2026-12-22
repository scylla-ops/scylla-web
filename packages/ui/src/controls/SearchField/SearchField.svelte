<script lang="ts">
  import SearchIcon from '@lucide/svelte/icons/search';
  import XIcon from '@lucide/svelte/icons/x';
  import type { HTMLInputAttributes } from 'svelte/elements';
  import { Input } from '../../primitives/index.ts';
  import { t } from '../../i18n/lingui.adapter.svelte.ts';
  import { swapIn, swapOut } from '../../motion/swap.ts';
  import { cn } from '../../utils/index.ts';
  import { focusOnSlash } from './search-field.attachments.ts';
  import { searchFieldMessages as messages } from './search-field.messages.ts';

  type Props = Omit<HTMLInputAttributes, 'type' | 'value' | 'size' | 'class' | 'oninput'> & {
    value?: string;
    /** The name of the field for a screen reader. */
    label: string;
    /** Each change of the text. A clear calls `onClear` instead, when it is set. */
    onInput?: (value: string) => void;
    onClear?: () => void;
    clearLabel?: string;
    /** "/" from the page puts the focus in the field. Only the main search of a page sets it. */
    shortcut?: boolean;
    /** `sm`: 32 px at each width, for a field in a dialog, a popover or a panel. */
    size?: 'default' | 'sm';
    /** On the root: its width. */
    class?: string;
  };

  let {
    value = $bindable(''),
    label,
    onInput,
    onClear,
    clearLabel,
    shortcut = false,
    size = 'default',
    class: className,
    onkeydown: callerKeydown,
    ...rest
  }: Props = $props();

  let root: HTMLDivElement | undefined = $state();
  /** Set until its exit motion ends. */
  let clearButton: HTMLButtonElement | undefined = $state();

  const clear = () => {
    value = '';
    if (onClear) onClear();
    else onInput?.('');
  };

  /**
   * Escape with text clears it, and the focus stays in the field. The event stops there, thus a
   * dialog or a panel around the field stays open; the next Escape goes to it.
   */
  const onkeydown: HTMLInputAttributes['onkeydown'] = event => {
    callerKeydown?.(event);
    if (event.defaultPrevented || event.key !== 'Escape' || !value) return;
    // An input method that composes takes Escape to cancel the composition, not the search.
    if (event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    event.stopPropagation();
    clear();
  };

  const clearAndFocus = () => {
    clear();
    root?.querySelector('input')?.focus();
  };
</script>

<div
  bind:this={root}
  data-slot="search-field"
  class={cn('relative flex items-center', size === 'sm' ? 'w-full' : 'w-full md:w-72', className)}
  {@attach shortcut && focusOnSlash}
>
  <SearchIcon
    class="pointer-events-none absolute left-3 size-4 text-muted-foreground"
    aria-hidden="true"
  />
  <Input
    {...rest}
    type="search"
    bind:value
    autocomplete="off"
    aria-label={label}
    aria-keyshortcuts={shortcut ? '/' : undefined}
    class={cn(
      // The clear button of the browser goes away: with `appearance-none` it does not show, but it
      // takes about 4 px of the text.
      'bg-background pr-9 pl-9 placeholder-shown:text-ellipsis [&::-webkit-search-cancel-button]:hidden',
      // Nothing is at the right of an empty field with no key: its placeholder takes the room, once
      // the clear button is gone.
      !shortcut && !clearButton && 'placeholder-shown:pr-3',
      size === 'sm' ? 'h-8' : 'h-11 md:h-8',
    )}
    oninput={event => onInput?.(event.currentTarget.value)}
    {onkeydown}
  />
  <!-- One place for the key and the clear button: the text of the field never moves. -->
  <span
    data-part="search-field-end"
    class="pointer-events-none absolute right-1.5 grid size-6 place-items-center"
  >
    {#if value}
      <button
        bind:this={clearButton}
        type="button"
        class="pointer-events-auto col-start-1 row-start-1 flex size-6 items-center justify-center rounded-md text-muted-foreground outline-hidden transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 motion-reduce:transition-none"
        aria-label={clearLabel ?? t(messages.clear)}
        disabled={rest.disabled}
        onclick={clearAndFocus}
        in:swapIn
        out:swapOut
      >
        <XIcon class="size-4" aria-hidden="true" />
      </button>
    {:else if shortcut}
      <kbd
        aria-hidden="true"
        class="col-start-1 row-start-1 hidden size-5 items-center justify-center rounded border bg-muted font-mono text-xs leading-none text-muted-foreground md:flex"
        in:swapIn
        out:swapOut
      >
        /
      </kbd>
    {/if}
  </span>
</div>
