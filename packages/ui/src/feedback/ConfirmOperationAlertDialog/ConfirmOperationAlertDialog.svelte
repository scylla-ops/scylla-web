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
    title?: string;
    description?: string;
    /** Says what the action does, e.g. "Deactivate". Default: "Continue". */
    continueLabel?: string;
    /** Says what the cancel does, e.g. "Stay". Default: "Cancel". */
    cancelLabel?: string;
    /** `default`: an action that takes nothing away, e.g. "Reactivate". */
    variant?: 'destructive' | 'default';
    isLoading?: boolean;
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
    body,
  }: Props = $props();
</script>

<!-- The parent owns `open`: it keeps the dialog open and disabled until the mutation settles. -->
<AlertDialog {open} {onOpenChange}>
  <AlertDialogContent>
    <AlertDialogHeader>
      <AlertDialogTitle>{title ?? t(confirmOperationMessages.title)}</AlertDialogTitle>
      <AlertDialogDescription>
        {description ?? t(confirmOperationMessages.description)}
      </AlertDialogDescription>
    </AlertDialogHeader>
    {@render body?.()}
    <AlertDialogFooter>
      <AlertDialogCancel onclick={() => onOpenChange(false)} disabled={isLoading}>
        {cancelLabel ?? t(confirmOperationMessages.cancel)}
      </AlertDialogCancel>
      <AlertDialogAction {variant} onclick={onContinue} disabled={isLoading}>
        {continueLabel ?? t(confirmOperationMessages.continue)}
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
