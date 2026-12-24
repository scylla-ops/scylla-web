<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import type { LucideIcon } from '../../icon.ts';
  import { Button, type ButtonSize, type ButtonVariant } from '../../primitives/index.ts';
  import { cn, endPress } from '../../utils/index.ts';
  import StableLabel from '../StableLabel/StableLabel.svelte';

  type Props = Omit<HTMLButtonAttributes, 'type' | 'disabled' | 'children'> & {
    label: string;
    /** The call runs: the button does nothing, and keeps its size and the focus. */
    pending?: boolean;
    /** The text while the call runs. Without it, a spinner takes the place of the label. */
    pendingLabel?: string;
    /** The labels of the other steps, for one button in a dialog of steps: it keeps one width. */
    reserve?: readonly string[];
    /** Before the label. */
    icon?: LucideIcon;
    variant?: ButtonVariant;
    size?: ButtonSize;
    /** For a button with no `<form>` around it. */
    onclick?: HTMLButtonAttributes['onclick'];
    /** Turns the button off. A missing right only, never a value: `onSubmit` checks the values. */
    blocked?: boolean;
  };

  let {
    label,
    pending = false,
    pendingLabel,
    reserve = [],
    icon: Icon,
    onclick,
    blocked = false,
    ...rest
  }: Props = $props();

  const spinning = $derived(pending && !pendingLabel);

  type ClickEvent = Parameters<NonNullable<HTMLButtonAttributes['onclick']>>[0];

  /** The second click of a double click sends nothing, also when the first call already ended. */
  const handleClick = (event: ClickEvent) => {
    if (event.detail > 1) {
      event.preventDefault();
      return;
    }
    // The text that a chip field holds joins its values before the form reads them.
    endPress();
    onclick?.(event);
  };
</script>

<!-- The main button of a form: active while a value is missing, off only while its call runs. -->
<Button
  {...rest}
  type={onclick ? 'button' : 'submit'}
  disabled={blocked}
  {pending}
  onclick={handleClick}
>
  {#if Icon}
    <Icon class={cn('size-4', spinning && 'opacity-0')} aria-hidden="true" />
  {/if}
  <StableLabel
    text={pending && pendingLabel ? pendingLabel : label}
    reserve={pendingLabel ? [...reserve, label, pendingLabel] : reserve}
    busy={spinning}
  />
</Button>
