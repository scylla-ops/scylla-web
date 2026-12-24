<script lang="ts">
  import type { Snippet } from 'svelte';
  import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
  } from '../../primitives/index.ts';
  import { t } from '../../i18n/lingui.adapter.svelte.ts';
  import { confirmOperationMessages } from './confirm-operation.messages.ts';

  interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onContinue: () => void;
    /** Asks with the name of the item and the action, e.g. "Delete the secret “TOKEN”?". */
    title: string;
    /** Default: "You can't undo this." */
    description?: string;
    /** Says what the action does, e.g. "Deactivate". */
    continueLabel: string;
    /** Says what the cancel does, e.g. "Stay". Default: "Cancel". */
    cancelLabel?: string;
    /** `default`: an action that takes nothing away, e.g. "Reactivate". */
    variant?: 'destructive' | 'default';
    /** Disables each button while the operation runs. */
    isLoading?: boolean;
    /** Disables only the main action, e.g. while the body loads: "Cancel" stays on. */
    continueDisabled?: boolean;
    /**
     * A second action, an `outline` button before the main one, e.g. "Keep" beside "Delete".
     * "Cancel" then goes to the left edge.
     */
    alternative?: { label: string; onSelect: () => void };
    /** More content between the description and the buttons, e.g. a command to copy. */
    body?: Snippet;
  }

  let {
    open,
    onOpenChange,
    onContinue,
    title,
    description,
    continueLabel,
    cancelLabel,
    variant = 'destructive',
    isLoading = false,
    continueDisabled = false,
    alternative,
    body,
  }: Props = $props();
</script>

<!-- The parent owns `open`: it keeps the dialog open and disabled until the mutation settles. -->
<AlertDialog {open} {onOpenChange}>
  <AlertDialogContent>
    <AlertDialogHeader>
      <AlertDialogTitle>{title}</AlertDialogTitle>
      <AlertDialogDescription>
        {description ?? t(confirmOperationMessages.description)}
      </AlertDialogDescription>
    </AlertDialogHeader>
    {@render body?.()}
    <AlertDialogFooter>
      <AlertDialogCancel
        data-dialog-dismiss
        class={alternative && 'sm:mr-auto'}
        onclick={() => onOpenChange(false)}
        disabled={isLoading}
      >
        {cancelLabel ?? t(confirmOperationMessages.cancel)}
      </AlertDialogCancel>
      {#if alternative}
        <AlertDialogAction variant="outline" onclick={alternative.onSelect} disabled={isLoading}>
          {alternative.label}
        </AlertDialogAction>
      {/if}
      <AlertDialogAction {variant} onclick={onContinue} disabled={isLoading || continueDisabled}>
        {continueLabel}
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
