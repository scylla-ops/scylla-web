<script lang="ts">
  import {
    createFieldErrors,
    FieldMessage,
    FormActions,
    formMessages,
    type IconChoice,
    IconField,
    SubmitButton,
  } from '@scylla/ui';
  import { Button, Input, Label } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { recentColors } from '@base/features/project';
  import ProjectChooser from '../components/ProjectChooser/ProjectChooser.svelte';
  import { addRunnerMessages as messages } from '@base/features/apps/presentation/messages/add-runner.messages.ts';
  import {
    DEFAULT_RUNNER_COLOR,
    DEFAULT_RUNNER_GLYPH,
  } from '@base/features/apps/presentation/presenters/runner-icon.presenter.ts';

  interface Props {
    workspaceId: string;
    name: string;
    icon: IconChoice;
    /** Only the admins of the workspace give an icon: `set_app_icon`. */
    canSetIcon: boolean;
    /** Empty: each project of the workspace. */
    projectIds: string[];
    someProjects: boolean;
    /** The runner is being made. */
    pending: boolean;
    onAdd: () => void;
    onCancel: () => void;
  }

  let {
    workspaceId,
    name = $bindable(),
    icon = $bindable(),
    canSetIcon,
    projectIds = $bindable(),
    someProjects = $bindable(),
    pending,
    onAdd,
    onCancel,
  }: Props = $props();

  const recent = recentColors();

  let form = $state<HTMLFormElement | null>(null);
  const errors = createFieldErrors(() => ({
    name: name.trim() === '' && formMessages.required,
    projects: someProjects && projectIds.length === 0 && messages.chooseAProject,
  }));
</script>

<form
  bind:this={form}
  novalidate
  class="flex flex-col gap-6"
  data-tour="add-runner-form"
  onsubmit={event => {
    event.preventDefault();
    if (!pending && errors.check(form)) onAdd();
  }}
>
  {#if canSetIcon}
    <IconField
      value={icon}
      onchange={next => (icon = next)}
      {recent}
      defaultGlyph={DEFAULT_RUNNER_GLYPH}
      defaultColor={DEFAULT_RUNNER_COLOR}
      avatar
    />
  {/if}

  <div class="flex max-w-sm flex-col gap-1.5">
    <Label for="runner-name">{t(messages.name)}</Label>
    <Input
      id="runner-name"
      bind:value={name}
      placeholder={t(messages.namePlaceholder)}
      autocomplete="off"
      aria-invalid={errors.errorOf('name') ? true : undefined}
      aria-describedby={errors.errorOf('name') ? 'runner-name-error' : undefined}
    />
    <FieldMessage id="runner-name-error" message={errors.errorOf('name')} />
  </div>

  <ProjectChooser
    {workspaceId}
    bind:someProjects
    bind:projectIds
    error={errors.errorOf('projects')}
  />

  <FormActions>
    <Button type="button" variant="outline" onclick={onCancel}>{t(messages.cancel)}</Button>
    <SubmitButton label={t(messages.add)} {pending} />
  </FormActions>
</form>
