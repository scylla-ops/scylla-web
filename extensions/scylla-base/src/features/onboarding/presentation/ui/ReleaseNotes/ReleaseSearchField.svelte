<script lang="ts">
  import SearchIcon from '@lucide/svelte/icons/search';
  import XIcon from '@lucide/svelte/icons/x';
  import { Input } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';

  interface Props {
    value: string;
    placeholder: string;
    label: string;
    clearLabel: string;
    onInput: (value: string) => void;
    onClear: () => void;
    class?: string;
  }

  let { value, placeholder, label, clearLabel, onInput, onClear, class: className }: Props =
    $props();

  let field: HTMLDivElement | undefined = $state();

  /** Escape clears the text, and the focus stays in the field. */
  const clearOnEscape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !value) return;
    event.preventDefault();
    onClear();
  };

  const clear = () => {
    onClear();
    field?.querySelector('input')?.focus();
  };
</script>

<div bind:this={field} class={cn('relative flex items-center', className)}>
  <SearchIcon
    class="pointer-events-none absolute left-3 size-4 text-muted-foreground"
    aria-hidden="true"
  />
  <Input
    type="search"
    class="h-11 bg-background pr-9 pl-9 md:h-8 [&::-webkit-search-cancel-button]:appearance-none"
    {placeholder}
    aria-label={label}
    autocomplete="off"
    {value}
    oninput={event => onInput(event.currentTarget.value)}
    onkeydown={clearOnEscape}
  />
  <!-- In the field from the start, hidden while it is empty: the text does not move. -->
  <button
    type="button"
    class={cn(
      'absolute right-1.5 flex size-6 items-center justify-center rounded-md text-muted-foreground outline-hidden transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
      !value && 'invisible',
    )}
    aria-label={clearLabel}
    tabindex={value ? 0 : -1}
    onclick={clear}
  >
    <XIcon class="size-4" aria-hidden="true" />
  </button>
</div>
