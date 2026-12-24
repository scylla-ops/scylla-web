<script lang="ts">
  import { untrack } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import { Badge, Button, Input, Label } from '@scylla/ui/primitives';
  import { createMutation } from '@scylla/core-sdk';
  import {
    createFieldErrors,
    FieldMessage,
    FormActions,
    formMessages,
    SubmitButton,
  } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import type { RepositoryLink } from '@base/features/integrations';
  import type {
    CreatedTrigger,
    GitSource,
    TriggerDraftKind,
    TriggerEntity,
  } from '@base/features/triggers/domain/entities/trigger.entity.ts';
  import { isRefused, refusedInField } from '@shared/presentation/presenters/field-refusal.presenter.ts';
  import { triggerMutations } from '@base/features/triggers/presentation/triggers.queries.ts';
  import { convertCronToLocal } from '@base/features/triggers/presentation/mappers/cron-timezone.mapper.ts';
  import { isCronExpressionValid } from '@base/features/triggers/domain/structs/cron-expression.struct.ts';
  import type { WebhookCondition } from '@base/features/triggers/domain/structs/webhook-condition.struct.ts';
  import {
    buildTriggerDraft,
    conditionsAreValid,
    triggerToConditions,
    triggerToDraftInputs,
    triggerToGitRules,
    type DraftInput,
    type GitRulesDraft,
  } from '@base/features/triggers/presentation/mappers/trigger-form.mapper.ts';
  import {
    gitKindHint,
    triggerKindLabel,
  } from '@base/features/triggers/presentation/presenters/trigger-source.presenter.ts';
  import UnsavedChanges from '@shared/presentation/ui/UnsavedChanges/UnsavedChanges.svelte';
  import ConditionsEditor from './ConditionsEditor/ConditionsEditor.svelte';
  import CronScheduleBuilder from './CronScheduleBuilder/CronScheduleBuilder.svelte';
  import GitRulesFields from './GitRulesFields/GitRulesFields.svelte';
  import GitVariables from './GitVariables/GitVariables.svelte';
  import TriggerFormSection from './TriggerFormSection.svelte';
  import TriggerInputsEditor from './TriggerInputsEditor/TriggerInputsEditor.svelte';
  import TriggerKindSelect from './TriggerKindSelect/TriggerKindSelect.svelte';
  import { triggersMessages } from '@base/features/triggers/presentation/messages/triggers.messages.ts';
  import type { GitEvents } from '@base/features/pipeline';

  interface Props {
    pipelineId: string;
    trigger?: TriggerEntity;
    /** The link of the project: `null` with no link, absent while unknown. */
    link?: RepositoryLink | null;
    /** A file pipeline: the `on` table of its file gives its Git triggers. */
    isFilePipeline?: boolean;
    /** The kind of a new trigger. None: a schedule. */
    initialKind?: TriggerDraftKind;
    /** An editor pipeline of a project of files: the Git kinds wait for the opt-in of an admin. */
    gitEvents?: GitEvents;
    onCancel: () => void;
    onSaved: (created?: CreatedTrigger) => void;
    onLinkRepository: () => void;
  }

  let {
    pipelineId,
    trigger,
    link,
    isFilePipeline = false,
    initialKind = 'cron',
    gitEvents,
    onCancel,
    onSaved,
    onLinkRepository,
  }: Props = $props();

  const createTrigger = createMutation(() => ({
    ...triggerMutations.create(pipelineId),
    meta: refusedInField({ TRIGGER_NAME_IN_USE: 'name' }),
  }));
  const updateTrigger = createMutation(() => ({
    ...triggerMutations.update(pipelineId),
    meta: refusedInField({ TRIGGER_NAME_IN_USE: 'name' }),
  }));
  /** The name that another trigger of the pipeline has: the server refused it. */
  let takenName = $state<string | null>(null);

  // svelte-ignore state_referenced_locally
  const isEdit = !!trigger;
  const isPending = $derived(createTrigger.isPending || updateTrigger.isPending);

  const gitOff = $derived(
    isFilePipeline
      ? 'fromFile'
      : link === null
        ? 'noLink'
        : gitEvents && !gitEvents.allowed
          ? 'notAllowed'
          : undefined,
  );

  // Seeded once: the page mounts the form again for another trigger.
  const DEFAULT_CRON = '0 9 * * *';

  // svelte-ignore state_referenced_locally
  let name = $state(trigger?.name ?? '');
  // svelte-ignore state_referenced_locally
  let kind = $state<TriggerDraftKind>(
    !trigger ? initialKind : trigger.source.kind === 'unknown' ? 'cron' : trigger.source.kind,
  );
  // svelte-ignore state_referenced_locally
  const storedCronExpression =
    trigger?.source.kind === 'cron' ? trigger.source.expression : undefined;
  /** In local time: `buildTriggerDraft` converts it to UTC. */
  let cronExpression = $state(
    storedCronExpression === undefined ? DEFAULT_CRON : convertCronToLocal(storedCronExpression),
  );
  // svelte-ignore state_referenced_locally
  let inputs = $state<DraftInput[]>(triggerToDraftInputs(trigger));
  // svelte-ignore state_referenced_locally
  let rules = $state<GitRulesDraft>(triggerToGitRules(trigger));
  // svelte-ignore state_referenced_locally
  let conditions = $state<WebhookCondition[]>(triggerToConditions(trigger));

  const held = $derived(JSON.stringify([name, kind, cronExpression, inputs, rules, conditions]));
  const opened = untrack(() => held);
  let saved = $state(false);

  /** An unknown source arm cannot be rendered, so it cannot be sent again. */
  // svelte-ignore state_referenced_locally
  const isUnknownSource = trigger?.source.kind === 'unknown';

  const gitSource = $derived<GitSource | null>(
    kind === 'cron' || kind === 'webhook' ? null : rules[kind],
  );

  /** The fields of chips with a text that they do not take: each one shows its reason. */
  const refused = new SvelteSet<string>();
  const markRefused = (field: string, isRefused: boolean) => {
    if (isRefused) refused.add(field);
    else refused.delete(field);
  };

  let form = $state<HTMLFormElement | null>(null);
  const errors = createFieldErrors(() => ({
    name: name.trim() === '' ? formMessages.required : name === takenName && triggersMessages.nameTaken,
    cron: kind === 'cron' && !isCronExpressionValid(cronExpression) && triggersMessages.cronNotValid,
    events:
      kind === 'pullRequest' &&
      rules.pullRequest.events.length === 0 &&
      triggersMessages.chooseAnEvent,
    conditions: kind === 'webhook' && !conditionsAreValid(conditions) && formMessages.notValid,
    chips: refused.size > 0 && formMessages.notValid,
  }));

  const changeRules = (source: GitSource) => {
    switch (source.kind) {
      case 'push':
        rules.push = source;
        break;
      case 'pullRequest':
        rules.pullRequest = source;
        break;
      case 'tag':
        rules.tag = source;
        break;
    }
  };

  const handleSubmit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (isUnknownSource || isPending || !errors.check(form)) return;
    const draft = buildTriggerDraft({
      name,
      kind,
      cronExpression,
      storedCronExpression,
      inputs,
      rules,
      conditions,
    });

    try {
      if (isEdit && trigger) {
        await updateTrigger.mutateAsync({ triggerId: trigger.id, draft });
        saved = true;
        onSaved();
      } else {
        const created = await createTrigger.mutateAsync(draft);
        saved = true;
        onSaved(created);
      }
    } catch (error) {
      // The global mutation handler toasts any other error.
      if (!isRefused(error, 'TRIGGER_NAME_IN_USE')) return;
      takenName = name;
      errors.check(form);
    }
  };
</script>

<form bind:this={form} novalidate class="flex flex-col gap-6" onsubmit={handleSubmit}>
  <!-- A field that takes the focus stops above the sticky row of buttons. -->
  <div
    class="grid grid-cols-1 items-start gap-5 [&_:where(input,textarea,button,[tabindex])]:scroll-mb-[calc(var(--form-actions-height,5rem)-var(--shell-bottom-inset,0px)+0.5rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
  >
    <div class="flex flex-col gap-5">
      <div class="contents" data-tour="trigger-general">
      <TriggerFormSection
        id="trigger-general-title"
        title={t(triggersMessages.generalSection)}
        hint={t(triggersMessages.generalSectionHint)}
      >
        <div class="flex flex-col gap-1.5">
          <Label for="trigger-name">{t(triggersMessages.name)}</Label>
          <Input
            id="trigger-name"
            autofocus
            value={name}
            disabled={isPending}
            placeholder="nightly-build"
            aria-invalid={errors.errorOf('name') ? true : undefined}
            aria-describedby={errors.errorOf('name') ? 'trigger-name-error' : undefined}
            oninput={event => (name = event.currentTarget.value)}
          />
          <FieldMessage id="trigger-name-error" message={errors.errorOf('name')} />
        </div>

        {#if isEdit}
          <div class="flex flex-col gap-1.5">
            <Label>{t(triggersMessages.type)}</Label>
            <div class="flex items-center gap-2">
              <Badge variant="secondary">
                {triggerKindLabel(isUnknownSource ? 'unknown' : kind, link?.provider)}
              </Badge>
              <span class="text-xs text-muted-foreground">{t(triggersMessages.typeLocked)}</span>
            </div>
          </div>
        {:else}
          <TriggerKindSelect
            value={kind}
            {gitOff}
            provider={link?.provider}
            disabled={isPending}
            onChange={next => (kind = next)}
            {onLinkRepository}
            onAllowGitEvents={gitEvents?.canManage ? () => gitEvents.ask('allow') : undefined}
          />
        {/if}
      </TriggerFormSection>
      </div>

      <div class="contents" data-tour="trigger-when">
      {#if gitSource}
        <TriggerFormSection
          id="trigger-when-title"
          title={t(triggersMessages.whenSection)}
          hint={gitKindHint(gitSource.kind, link)}
        >
          <GitRulesFields
            source={gitSource}
            provider={link?.provider}
            disabled={isPending}
            onChange={changeRules}
            onRefuse={markRefused}
          />
        </TriggerFormSection>
      {:else if kind === 'cron'}
        <TriggerFormSection
          id="trigger-schedule-title"
          title={t(triggersMessages.schedule)}
          hint={t(triggersMessages.scheduleSectionHint)}
        >
          <CronScheduleBuilder
            initialValue={cronExpression}
            onChange={expression => (cronExpression = expression)}
            invalid={!!errors.errorOf('cron')}
          />
        </TriggerFormSection>
      {:else}
        <TriggerFormSection
          id="trigger-webhook-title"
          title={t(triggersMessages.webhookSection)}
          hint={t(triggersMessages.webhookSectionHint)}
        >
          <p class="text-xs text-muted-foreground">{t(triggersMessages.signatureHint)}</p>
        </TriggerFormSection>
      {/if}
      </div>
    </div>

    <div class="flex flex-col gap-5">
      {#if gitSource}
        <TriggerFormSection
          id="trigger-variables-title"
          title={t(triggersMessages.variablesSection)}
          hint={t(triggersMessages.variablesHint)}
        >
          <GitVariables kind={gitSource.kind} {link} />
        </TriggerFormSection>
      {:else if kind === 'webhook'}
        <TriggerFormSection
          id="trigger-conditions-title"
          title={t(triggersMessages.conditionsSection)}
          hint={t(triggersMessages.conditionsSectionHint)}
        >
          <ConditionsEditor
            {conditions}
            disabled={isPending}
            showErrors={!!errors.errorOf('conditions')}
            onChange={next => (conditions = next)}
            onRefuse={markRefused}
          />
        </TriggerFormSection>
      {/if}
      <TriggerFormSection
        id="trigger-inputs-title"
        title={t(triggersMessages.inputs)}
        hint={t(triggersMessages.inputsSectionHint)}
      >
        <TriggerInputsEditor
          {inputs}
          onChange={next => (inputs = next)}
          allowJsonPointer={kind === 'webhook'}
        />
      </TriggerFormSection>
    </div>
  </div>

  <FormActions sticky>
    <Button type="button" variant="outline" onclick={onCancel} disabled={isPending}>
      {t(triggersMessages.cancel)}
    </Button>
    <span class="contents" data-tour="trigger-submit">
      <SubmitButton
        label={isEdit ? t(triggersMessages.save) : t(triggersMessages.create)}
        pending={isPending}
        blocked={isUnknownSource}
      />
    </span>
  </FormActions>
</form>

<UnsavedChanges dirty={held !== opened && !saved} />
