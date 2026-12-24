<script lang="ts">
  import { createMutation } from '@scylla/core-sdk';
  import {
    FormItemType,
    ScyllaDialog,
    ScyllaForm,
    SubmitButton,
    type FormItem,
    type FormValues,
  } from '@scylla/ui';
  import { Button, DialogFooter } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import type { SecretEntity } from '@base/features/secret/domain/entities/secret.entity.ts';
  import {
    secretMutations,
    type UpdateSecretValues,
  } from '@base/features/secret/presentation/secret.queries.ts';
  import ReplaceSecretValueDialog from './ReplaceSecretValueDialog.svelte';
  import { editSecretMessages as messages } from '@base/features/secret/presentation/messages/edit-secret.messages.ts';

  interface Props {
    open: boolean;
    /** It stays while the dialogs close: give `shown` of a dialog target. */
    secret: SecretEntity | null;
    projectId: string;
    onClose: () => void;
  }

  let { open, secret, projectId, onClose }: Props = $props();

  const update = createMutation(() => secretMutations.update(projectId));

  /**
   * The typed value, for the form when the person comes back from the warning. A secret value must
   * not stay in memory: it goes when the dialogs close.
   */
  let typed = $state.raw<UpdateSecretValues | null>(null);
  /** The warning is open, over the form that waits. */
  let confirming = $state(false);

  const items = $derived<readonly FormItem<'value'>[]>([
    {
      id: 'value',
      label: t(messages.newValue),
      defaultValue: typed?.secretId === secret?.id ? typed?.value : undefined,
      type: FormItemType.Input,
      inputType: 'text',
    },
  ]);

  /** A new value breaks what the old one gave: the pipelines that use it are listed first. */
  const handleSubmit = ({ value }: FormValues<'value'>) => {
    if (!secret || !value.trim()) return;
    typed = { secretId: secret.id, value };
    confirming = true;
  };

  const finish = () => {
    confirming = false;
    typed = null;
    onClose();
  };

  /** Closes on success only: after a refusal, the person tries again with the same value. */
  const replace = () => {
    if (typed) update.mutate(typed, { onSuccess: finish });
  };
</script>

<!-- Not `FormDialog`: after the warning, the form opens again with the typed value, and Escape or a
  click outside must not lose it. -->
<ScyllaDialog
  open={open && !confirming}
  onOpenChange={next => {
    if (!next) finish();
  }}
  title={t(messages.title(secret?.name ?? ''))}
  dismissible={typed ? 'button' : true}
>
  <ScyllaForm {items} onSubmit={handleSubmit}>
    {#snippet footer()}
      <DialogFooter>
        <Button type="button" variant="outline" data-dialog-dismiss onclick={finish}>
          {t(messages.cancel)}
        </Button>
        <SubmitButton label={t(messages.save)} />
      </DialogFooter>
    {/snippet}
  </ScyllaForm>
</ScyllaDialog>

<ReplaceSecretValueDialog
  open={confirming}
  {projectId}
  secretName={secret?.name ?? ''}
  pending={update.isPending}
  onCancel={() => (confirming = false)}
  onConfirm={replace}
/>
