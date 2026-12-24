<script lang="ts">
  import {
    createFieldErrors,
    ErrorState,
    FieldMessage,
    fold,
    formMessages,
    SubmitButton,
    unfold,
  } from '@scylla/ui';
  import { Button, Checkbox, DialogFooter, Input, Label } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import type { FragmentEntity } from '@base/features/pipeline/domain/entities/fragment.entity.ts';
  import type { PipelineNodeEntity } from '@base/features/pipeline/domain/entities/pipeline-node.entity.ts';
  import { libraryMessages } from '@base/features/pipeline/presentation/messages/library.messages.ts';
  import { nodeIdIssueText } from '@base/features/pipeline/presentation/presenters/node-issue.presenter.ts';
  import type { EditorLibrary } from '../editor-library.state.svelte.ts';
  import { createSaveFragment } from './save-fragment.state.svelte.ts';
  import FragmentParametersTable from './FragmentParametersTable.svelte';
  import TagsField from './TagsField.svelte';
  import TextArea from './TextArea.svelte';
  import VisibilityChoice from './VisibilityChoice.svelte';

  interface Props {
    nodes: PipelineNodeEntity[];
    replaceable: boolean;
    library: EditorLibrary;
    pipelineName: string;
    onSaved: (fragment: FragmentEntity, replace: boolean) => void;
    onCancel: () => void;
  }

  let { nodes, replaceable, library, pipelineName, onSaved, onCancel }: Props = $props();

  // svelte-ignore state_referenced_locally
  const draft = createSaveFragment({ nodes, replaceable, library, pipelineName, onSaved });

  let form = $state<HTMLFormElement | null>(null);
  const errors = createFieldErrors(() => ({
    name: !!draft.nameIssue && (draft.name.trim() ? formMessages.notValid : formMessages.required),
    version:
      !!draft.existing &&
      !draft.nameIssue &&
      !draft.confirmed &&
      libraryMessages.acceptNewVersion,
  }));
  /** The precise reason as soon as a name is typed; an empty field is wrong after the submit only. */
  const nameMessage = $derived.by(() => {
    if (!draft.name || !draft.nameIssue) return errors.errorOf('name');
    if (draft.nameIssue.kind === 'taken') return t(libraryMessages.nameTaken);
    if (draft.nameIssue.kind === 'used') return t(libraryMessages.nameUsed);
    return nodeIdIssueText(draft.nameIssue);
  });
  const nameHint = $derived(
    draft.name && !draft.existing ? t(libraryMessages.nameHint(draft.name.trim())) : '',
  );
</script>

<!-- The body of the dialog scrolls, under its sticky footer: the form has no scroll of its own. -->
<form
  bind:this={form}
  class="flex flex-col gap-5"
  novalidate
  onsubmit={event => {
    event.preventDefault();
    if (!draft.saving && errors.check(form)) draft.save();
  }}
>
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <div class="flex flex-col gap-1.5">
      <Label for="fragment-name">{t(libraryMessages.name)}</Label>
      <Input
        id="fragment-name"
        bind:value={draft.name}
        class="font-mono"
        autocomplete="off"
        aria-invalid={nameMessage ? true : undefined}
        aria-describedby={nameMessage || nameHint ? 'fragment-name-hint' : undefined}
      />
      <FieldMessage id="fragment-name-hint" message={nameMessage} />
      {#if !nameMessage && nameHint}
        <p id="fragment-name-hint" class="text-xs text-muted-foreground">{nameHint}</p>
      {/if}
    </div>
    <TagsField {draft} />
  </div>

  <!-- With no library, the form cannot tell a new fragment from a new version of one. -->
  {#if library.failure}
    <div class="rounded-md border border-border" in:unfold out:fold>
      <ErrorState size="compact" {...library.failure} />
    </div>
  {/if}

  {#if draft.existing && !draft.nameIssue}
    <!-- The name of another fragment: saving changes it for each pipeline that links it. -->
    <label
      class="flex items-center gap-2.5 rounded-md border border-warning/40 bg-warning/10 px-3 py-2.5"
    >
      <Checkbox
        bind:checked={draft.confirmed}
        aria-invalid={errors.errorOf('version') ? true : undefined}
        aria-describedby={errors.errorOf('version') ? 'fragment-version-error' : undefined}
      />
      <span class="min-w-0 text-sm">
        <span class="block font-medium">
          {t(libraryMessages.newVersionOf(draft.existing.name, draft.versionNumber))}
        </span>
        <span class="text-muted-foreground">{t(libraryMessages.newVersionWarning)}</span>
      </span>
    </label>
    <!-- Under the box, not one `gap-5` lower. -->
    <FieldMessage
      id="fragment-version-error"
      class="-mt-3.5"
      message={errors.errorOf('version')}
    />
  {/if}

  {#if draft.existing}
    <TextArea id="fragment-changes" label={t(libraryMessages.changes)} bind:value={draft.changes} />
  {:else}
    <TextArea
      id="fragment-description"
      label={t(libraryMessages.description)}
      bind:value={draft.description}
    />
  {/if}

  <FragmentParametersTable {draft} />
  <VisibilityChoice workspaceName={library.workspaceName} />

  <label class="flex items-center gap-2.5">
    <Checkbox bind:checked={draft.replace} disabled={!replaceable} />
    <span class="min-w-0 text-sm">
      <span class="block font-medium">{t(libraryMessages.replaceSelection)}</span>
      <span class="text-muted-foreground">
        {replaceable
          ? t(libraryMessages.replaceSelectionDetail(nodes.length, draft.name.trim() || '…'))
          : t(libraryMessages.replaceBlockedByPort)}
      </span>
    </span>
  </label>

  <DialogFooter>
    <!-- The form stays on the page while the dialog closes: a button with no type would save it. -->
    <Button type="button" variant="outline" data-dialog-dismiss onclick={onCancel}>
      {t(libraryMessages.cancel)}
    </Button>
    <SubmitButton
      label={t(
        draft.existing
          ? libraryMessages.publishVersion(draft.versionNumber)
          : libraryMessages.saveVersion(1),
      )}
      pending={draft.saving}
      blocked={!draft.ready}
    />
  </DialogFooter>
</form>
