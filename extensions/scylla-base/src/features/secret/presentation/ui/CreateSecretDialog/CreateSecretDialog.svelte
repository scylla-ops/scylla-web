<script lang="ts">
  import { createMutation } from '@scylla/core-sdk';
  import { FormDialog, type FormValues } from '@scylla/ui';
  import { t, activeLocale } from '@scylla/ui/i18n';
  import { secretMutations } from '@base/features/secret/presentation/secret.queries.ts';
  import {
    createSecretsItems,
  } from '@base/features/secret/presentation/presenters/secret-form.presenter.ts';
  import { fieldErrorsOf, refusedInField } from '@shared/presentation/presenters/field-refusal.presenter.ts';
  import { secretMessages } from '@base/features/secret/presentation/messages/secret.messages.ts';

  interface Props {
    projectId: string;
    open: boolean;
    setOpen: (open: boolean) => void;
  }

  let { projectId, open, setOpen }: Props = $props();

  const REFUSALS = { SECRET_NAME_IN_USE: 'name' } as const;
  const createSecret = createMutation(() => ({
    ...secretMutations.create(projectId),
    meta: refusedInField(REFUSALS),
  }));

  // Reading the locale rebuilds the labels on a switch.
  const items = $derived((activeLocale(), createSecretsItems()));

  const handleSubmit = ({ name, value }: FormValues<'name' | 'value'>) => {
    // Rejects whitespace-only input.
    if (!name.trim() || !value.trim()) return;

    // Closes on success only: a refusal keeps the value, which nobody can read again.
    createSecret.mutate({ name, value }, { onSuccess: () => setOpen(false) });
  };
</script>

<FormDialog
  {open}
  onOpenChange={setOpen}
  title={t(secretMessages.createSecret)}
  {items}
  isPending={createSecret.isPending}
  errors={fieldErrorsOf(createSecret.error, REFUSALS)}
  onSubmit={handleSubmit}
/>
