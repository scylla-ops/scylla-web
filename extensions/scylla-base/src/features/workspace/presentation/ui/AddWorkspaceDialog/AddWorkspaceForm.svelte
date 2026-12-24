<script lang="ts">
  import { openWorkspace } from '@platform/context';
  import { createMutation } from '@scylla/core-sdk';
  import {
    IconField,
    ScyllaForm,
    SubmitButton,
    type FormValues,
    type IconChoice,
  } from '@scylla/ui';
  import { Button, DialogFooter } from '@scylla/ui/primitives';
  import { activeLocale, t } from '@scylla/ui/i18n';
  import { recentColors } from '@base/features/project';
  import { workspaceMutations } from '@base/features/workspace/presentation/workspace.queries.ts';
  import { createWorkspaceItems } from '@base/features/workspace/presentation/presenters/workspace-form.presenter.ts';
  import {
    DEFAULT_WORKSPACE_COLOR,
    DEFAULT_WORKSPACE_GLYPH,
    workspaceIconChange,
  } from '@base/features/workspace/presentation/presenters/workspace-icon.presenter.ts';
  import { fieldErrorsOf, refusedInField } from '@shared/presentation/presenters/field-refusal.presenter.ts';
  import { workspaceMessages } from '@base/features/workspace/presentation/messages/workspace.messages.ts';

  interface Props {
    close: () => void;
    hideCancel?: boolean;
    /** The person stays on the page, in the workspace of before. */
    stay?: boolean;
  }

  let { close, hideCancel = false, stay = false }: Props = $props();

  const REFUSALS = { SLUG_IN_USE: 'slug' } as const;
  const createWorkspace = createMutation(() => ({
    ...workspaceMutations.create(),
    meta: refusedInField(REFUSALS),
  }));
  /** From the submit: the icon is read before the call starts. */
  let sending = $state(false);
  const isPending = $derived(sending || createWorkspace.isPending);
  let icon = $state<IconChoice>({ kind: 'default' });
  const recent = recentColors();

  // Reading the locale rebuilds the labels on a switch.
  const items = $derived((activeLocale(), createWorkspaceItems()));

  const handleSubmit = async ({ name, slug }: FormValues<'name' | 'slug'>) => {
    if (isPending) return;
    sending = true;
    try {
      const iconChange = await workspaceIconChange(icon, undefined);
      createWorkspace.mutate(
        { name: name.trim(), slug: slug.trim() || undefined, icon: iconChange },
        {
          onSuccess: workspace => {
            close();
            if (!stay) openWorkspace(workspace);
          },
        },
      );
    } finally {
      sending = false;
    }
  };
</script>

<ScyllaForm {items} {isPending} errors={fieldErrorsOf(createWorkspace.error, REFUSALS)} onSubmit={handleSubmit}>
  {#snippet leading()}
    <IconField
      value={icon}
      onchange={next => (icon = next)}
      {recent}
      defaultGlyph={DEFAULT_WORKSPACE_GLYPH}
      defaultColor={DEFAULT_WORKSPACE_COLOR}
      disabled={isPending}
    />
  {/snippet}
  {#snippet footer({ isPending })}
    <DialogFooter>
      {#if !hideCancel}
        <Button
          type="button"
          variant="outline"
          data-dialog-dismiss
          onclick={close}
          disabled={isPending}
        >
          {t(workspaceMessages.cancel)}
        </Button>
      {/if}
      <SubmitButton
        label={t(workspaceMessages.createSubmit)}
        pendingLabel={t(workspaceMessages.creating)}
        pending={isPending}
      />
    </DialogFooter>
  {/snippet}
</ScyllaForm>
