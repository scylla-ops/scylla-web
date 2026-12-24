<script lang="ts" generics="TId extends string">
  import { Button, DialogFooter } from '../../primitives/index.ts';
  import SubmitButton from '../../controls/SubmitButton/SubmitButton.svelte';
  import ScyllaDialog from '../../feedback/ScyllaDialog/ScyllaDialog.svelte';
  import { t } from '../../i18n/lingui.adapter.svelte.ts';
  import ScyllaForm from '../ScyllaForm/ScyllaForm.svelte';
  import { formDialogMessages } from './form-dialog.messages.ts';
  import type { FormItem, FormValues } from '../scylla-form.struct.ts';

  interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description?: string;
    items: readonly FormItem<TId>[];
    isPending?: boolean;
    submitLabel?: string;
    pendingLabel?: string;
    onSubmit: (values: FormValues<TId>) => void;
    /** Messages from the server, under their field (`ScyllaForm`). */
    errors?: Partial<Record<NoInfer<TId>, string>>;
    hideCancel?: boolean;
  }

  let {
    open,
    onOpenChange,
    title,
    description,
    items,
    isPending = false,
    submitLabel,
    pendingLabel,
    onSubmit,
    errors,
    hideCancel = false,
  }: Props = $props();

  const idleLabel = $derived(submitLabel ?? t(formDialogMessages.create));
  const busyLabel = $derived(pendingLabel ?? t(formDialogMessages.creating));
</script>

<!-- It stays open while the call runs: no Escape, no click outside, the close button off. -->
<ScyllaDialog {open} {onOpenChange} {title} {description} dismissible={!hideCancel} busy={isPending}>
  <ScyllaForm {items} {isPending} {onSubmit} {errors}>
    {#snippet footer({ isPending: pending })}
      <DialogFooter>
        {#if !hideCancel}
          <Button
            type="button"
            variant="outline"
            data-dialog-dismiss
            onclick={() => onOpenChange(false)}
            disabled={pending}
          >
            {t(formDialogMessages.cancel)}
          </Button>
        {/if}
        <!-- The button keeps the width of its longer label: Cancel does not move at the submit. -->
        <SubmitButton label={idleLabel} pendingLabel={busyLabel} {pending} />
      </DialogFooter>
    {/snippet}
  </ScyllaForm>
</ScyllaDialog>
