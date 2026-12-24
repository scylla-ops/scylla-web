<script lang="ts">
  import { createMutation } from '@scylla/core-sdk';
  import { createFieldErrors, FieldMessage, formMessages, SubmitButton } from '@scylla/ui';
  import { Button, Input, Label } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { isCronExpressionValid } from '@base/features/triggers/domain/structs/cron-expression.struct.ts';
  import { buildTriggerDraft } from '@base/features/triggers/presentation/mappers/trigger-form.mapper.ts';
  import { triggerPanelMessages } from '@base/features/triggers/presentation/messages/trigger-panel.messages.ts';
  import { triggersMessages } from '@base/features/triggers/presentation/messages/triggers.messages.ts';
  import { isRefused, refusedInField } from '@shared/presentation/presenters/field-refusal.presenter.ts';
  import { triggerMutations } from '@base/features/triggers/presentation/triggers.queries.ts';
  import CronScheduleBuilder from '@base/features/triggers/presentation/ui/components/trigger-form/CronScheduleBuilder/CronScheduleBuilder.svelte';

  interface Props {
    pipelineId: string;
    /** A name that no trigger of the pipeline has. */
    defaultName: string;
    /** The schedule is created, or the user cancels. */
    onClose: () => void;
    /** The inputs of a schedule are in the full editor. */
    onFullEditor: () => void;
  }

  let { pipelineId, defaultName, onClose, onFullEditor }: Props = $props();

  // The default of the full editor: each day at 09:00, local time.
  const DEFAULT_CRON = '0 9 * * *';
  const id = $props.id();

  // svelte-ignore state_referenced_locally
  let name = $state(defaultName);
  let expression = $state(DEFAULT_CRON);

  const create = createMutation(() => ({
    ...triggerMutations.create(pipelineId),
    meta: refusedInField({ TRIGGER_NAME_IN_USE: 'name' }),
  }));
  /** The name that another trigger of the pipeline has: the server refused it. */
  let takenName = $state<string | null>(null);
  let form = $state<HTMLFormElement | null>(null);
  const errors = createFieldErrors(() => ({
    name: name.trim() === '' ? formMessages.required : name === takenName && triggersMessages.nameTaken,
    cron: !isCronExpressionValid(expression) && triggersMessages.cronNotValid,
  }));

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (create.isPending || !errors.check(form)) return;
    const draft = buildTriggerDraft({ name, kind: 'cron', cronExpression: expression, inputs: [] });
    create.mutate(draft, {
      onSuccess: onClose,
      onError: error => {
        if (!isRefused(error, 'TRIGGER_NAME_IN_USE')) return;
        takenName = name;
        errors.check(form);
      },
    });
  };
</script>

<!-- A new schedule in the panel: a name and a time. The full editor adds the inputs. -->
<form
  bind:this={form}
  novalidate
  class="mx-2 mt-2 flex flex-col gap-3 rounded-lg border bg-background p-3"
  aria-labelledby="{id}-title"
  onsubmit={submit}
>
  <h3 id="{id}-title" class="text-sm">{t(triggerPanelMessages.newSchedule)}</h3>
  <div class="flex flex-col gap-1.5">
    <Label for="{id}-name">{t(triggersMessages.name)}</Label>
    <Input
      id="{id}-name"
      bind:value={name}
      autocomplete="off"
      aria-invalid={errors.errorOf('name') ? true : undefined}
      aria-describedby={errors.errorOf('name') ? `${id}-name-error` : undefined}
    />
    <FieldMessage id="{id}-name-error" message={errors.errorOf('name')} />
  </div>
  <CronScheduleBuilder
    initialValue={DEFAULT_CRON}
    onChange={value => (expression = value)}
    invalid={!!errors.errorOf('cron')}
  />
  <p class="flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
    {t(triggerPanelMessages.fullEditorHint)}
    <Button
      type="button"
      variant="link"
      size="xs"
      class="h-auto p-0 text-xs"
      onclick={onFullEditor}
    >
      {t(triggerPanelMessages.openFullEditor)}
    </Button>
  </p>
  <div class="flex items-center justify-end gap-2">
    <Button type="button" variant="ghost" size="sm" onclick={onClose}>{t(triggersMessages.cancel)}</Button>
    <SubmitButton size="sm" label={t(triggersMessages.create)} pending={create.isPending} />
  </div>
</form>
