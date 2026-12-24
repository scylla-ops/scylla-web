<script lang="ts">
  import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
  import { i18n } from '@lingui/core';
  import {
    activeWorkspaceSlug,
    contextStore,
    currentSearch,
    scyllaNavigate,
  } from '@platform/context';
  import { createMutation } from '@scylla/core-sdk';
  import {
    FormActions,
    type FormItem,
    FormItemType,
    type FormValues,
    type IconChoice,
    IconField,
    PageFrame,
    PageHeader,
    ScyllaForm,
    SubmitButton,
  } from '@scylla/ui';
  import { Button } from '@scylla/ui/primitives';
  import { toRune } from '@scylla/ui/stores';
  import { t } from '@scylla/ui/i18n';
  import { toast } from '@scylla/ui/utils';
  import { ToastMessages } from '@shared/utils/toast-messages.ts';
  import {
    groupChoiceComplete,
    groupChoiceOf,
    type ProjectGroupChoice,
  } from '@base/features/project/domain/entities/project-group.entity.ts';
  import { projectMessages as messages } from '@base/features/project/presentation/messages/project.messages.ts';
  import {
    DEFAULT_PROJECT_GLYPH,
    iconChangeOf,
  } from '@base/features/project/presentation/presenters/project-icon.presenter.ts';
  import {
    newProjectGroupIn,
    withNewProjectGroup,
  } from '@base/features/project/presentation/presenters/new-project.presenter.ts';
  import { projectMutations } from '@base/features/project/presentation/project.queries.ts';
  import { recentColors } from '@base/features/project/presentation/recent-colors.user-state.ts';
  import UnsavedChanges from '@shared/presentation/ui/UnsavedChanges/UnsavedChanges.svelte';
  import GroupField from '../GroupField/GroupField.svelte';

  const context = toRune(contextStore);
  const workspaceId = $derived(context().workspace.id);
  // The group of the button that opened the page: « New project » of a group, its "+" or its card.
  const groupId = newProjectGroupIn(currentSearch());
  const backHref = $derived(
    withNewProjectGroup(
      `/${context().workspace.slug ?? activeWorkspaceSlug() ?? ''}/projects/new`,
      groupId,
    ),
  );

  const createProject = createMutation(() => projectMutations.create());
  /** From the submit: the icon is read before the call starts. */
  let sending = $state(false);
  const isPending = $derived(sending || createProject.isPending);
  let icon = $state<IconChoice>({ kind: 'default' });
  let group = $state<ProjectGroupChoice>(groupChoiceOf(groupId));
  const recent = recentColors();

  let typed = $state(false);
  let saved = $state(false);
  const started = groupChoiceOf(groupId);
  const dirty = $derived(
    !saved &&
      (typed || icon.kind !== 'default' || JSON.stringify(group) !== JSON.stringify(started)),
  );

  const items: readonly FormItem<'name' | 'description'>[] = $derived([
    {
      id: 'name',
      label: t(messages.projectName),
      placeholder: t(messages.projectNamePlaceholder),
      type: FormItemType.Input,
      inputType: 'text',
    },
    {
      id: 'description',
      label: t(messages.description),
      placeholder: t(messages.descriptionPlaceholder),
      type: FormItemType.Textarea,
      maxLength: 1024,
      optional: true,
    },
  ]);

  const submit = async ({ name, description }: FormValues<'name' | 'description'>) => {
    // A project needs a workspace: the toast says so.
    if (!name.trim() || !workspaceId) {
      toast.error(i18n._(ToastMessages.PROJECT_NAME_REQUIRED_ERROR));
      return;
    }
    if (isPending) return;
    sending = true;
    try {
      const iconChange = await iconChangeOf(icon, undefined);
      createProject.mutate(
        {
          name: name.trim(),
          workspaceId,
          description: description.trim() || undefined,
          icon: iconChange,
          group,
        },
        {
          onSuccess: () => {
            saved = true;
            scyllaNavigate.goToWorkspaceRoute('/projects');
          },
        },
      );
    } finally {
      sending = false;
    }
  };
</script>

{#snippet step()}{t(messages.regularStep)}{/snippet}

<PageFrame width="column" data-tour="add-project-form">
  <PageHeader
    title={t(messages.nameTitle)}
    description={t(messages.regularDescription)}
    meta={step}
  />

  <ScyllaForm
    {items}
    class="gap-4 rounded-xl border bg-card p-5"
    {isPending}
    extraValid={groupChoiceComplete(group)}
    onSubmit={submit}
    onChanged={changed => (typed = changed)}
  >
    {#snippet leading()}
      <IconField
        value={icon}
        onchange={next => (icon = next)}
        {recent}
        defaultGlyph={DEFAULT_PROJECT_GLYPH}
        disabled={isPending}
      />
    {/snippet}
    {#snippet trailing({ submitted })}
      {#if workspaceId}
        <GroupField
          {workspaceId}
          value={group}
          onchange={next => (group = next)}
          error={submitted && !groupChoiceComplete(group) ? t(messages.groupNameMissing) : undefined}
          disabled={isPending}
        />
      {/if}
    {/snippet}
    {#snippet footer({ isPending })}
      <FormActions class="pt-2">
        <Button href={backHref} variant="outline">
          <ArrowLeftIcon aria-hidden="true" />
          {t(messages.back)}
        </Button>
        <SubmitButton label={t(messages.createSubmit)} pending={isPending} />
      </FormActions>
    {/snippet}
  </ScyllaForm>
</PageFrame>

<UnsavedChanges {dirty} />
